import { signal, type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { P } from '@core/modelo';
import { AppStore, type Movement } from '@core/state';
import { CashFlow, EconomicEffect, MovementKind } from '@core/utils/movement-kinds';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { Pantalla } from '@ui/pantalla';
import type { ContextoDeDatos } from '@shared/graficas';
import { describe, expect, it, vi } from 'vitest';
import { ExploradorFachada } from '../../explorador.fachada';
import { ExploradorDeReportesComponent } from '../explorador-de-reportes/explorador-de-reportes';
import { compararMovimientosDelExplorador, referenciaEquivalente } from './comparar-movimientos';

const base = '2026-11-01';
const anterior = '2026-10-02';
function movimiento(
  id: string,
  date: string,
  valor: string,
  categoria: string,
  anulacion: { reversalOf?: string; reversedBy?: string } = {},
) {
  const monto = { amount: valor, currency: 'COP' };
  return {
    id,
    date,
    kind: MovementKind.expense,
    effect: EconomicEffect.expense,
    flow: CashFlow.outflow,
    origin: 0,
    description: id,
    createdAt: date + 'T12:00:00Z',
    amount: { base: monto, original: monto, rate: '1', rateAsOf: date },
    links: { account: 'a', category: categoria },
    linkNames: { account: { id: 'a', name: 'Banco' }, category: { id: categoria, name: categoria } },
    reversalOf: anulacion.reversalOf ?? null,
    reversedBy: anulacion.reversedBy ?? null,
    purchaseApr: null,
  };
}

function montar({ permiso = true, parcial = false } = {}) {
  const consultas: string[] = [];
  const transport = new TransportFalso()
    .responder('POST /api/v1/movements/search', ({ body }) => {
      const rango = (body as { filter: { range: { start: string } } }).filter.range;
      consultas.push(rango.start);
      const items =
        rango.start === base
          ? [
              movimiento('principal', base, '130000', 'Mercado'),
              movimiento('anulado', base, '20000', 'Mercado', { reversedBy: 'reverso' }),
              movimiento('reverso', base, '20000', 'Mercado', { reversalOf: 'anulado' }),
              movimiento('nuevo', base, '40000', 'Viaje'),
            ]
          : rango.start === anterior
            ? [movimiento('previo', anterior, '90000', 'Mercado')]
            : [];
      return {
        body: {
          items,
          page: 1,
          size: 100,
          total: items.length + (parcial && rango.start === anterior ? 1 : 0),
          hasNext: false,
        },
      };
    })
    .responder('GET /api/v1/reports/saved', { body: [] });
  const montaje = pruebaRender(ExploradorDeReportesComponent, {
    session: sesionDe()
      .sinCapacidades()
      .conCapacidad(P.reportes.ver, P.reportes.comparativo.ver, ...(permiso ? [P.movimientos.ver] : [])),
    transport,
    providers: [
      provideRouter([]) as unknown as Provider,
      {
        provide: Pantalla,
        useValue: { tamano: signal('expandido'), dispositivo: signal('ultra'), orientacion: signal('horizontal') },
      },
    ],
  });
  const e = montaje.fixture.debugElement.injector.get(ExploradorFachada);
  e.desde.set(base);
  e.hasta.set('2026-11-30');
  e.preset.set('custom');
  montaje.cambios();
  const raiz = montaje.fixture.nativeElement as HTMLElement;
  return { ...montaje, e, raiz, consultas, store: montaje.fixture.debugElement.injector.get(AppStore) };
}
const vista = (id: string, date: string, amount: number, category: string, accountId: string): Movement => ({
  id,
  date,
  amount: -amount,
  category,
  accountId,
  kind: 'expense',
  effect: 'expense',
  description: id,
  status: 'confirmed',
});

const tabla = '[data-slot=explorador-comparacion-tabla]';

describe('Comparación periodos del Explorador Ultrawide', () => {
  it('cruza categoría/cuenta y conserva medidas no aditivas sin inventar un cero si falta un grupo', () => {
    const ctx: ContextoDeDatos = {
      locale: 'es-CO',
      granularidad: 'day',
      t: (clave) => clave,
      nombreDeCuenta: (id) => id,
      tipoDeCuenta: () => 'checking',
      tipoDeMovimiento: (m) => m.kind,
    };
    const actual = {
      rango: { start: base, end: '2026-11-30' },
      movs: [vista('a', base, 120, 'Mercado', 'Caja'), vista('b', base, 80, 'Nuevo', 'Ahorro')],
    };
    const previo = {
      rango: { start: anterior, end: '2026-10-31' },
      movs: [vista('c', anterior, 100, 'Mercado', 'Caja')],
    };
    const comparado = compararMovimientosDelExplorador(
      actual,
      previo,
      { medida: 'average', dimension: 'category', secundaria: 'account' },
      ctx,
    );
    expect(comparado.filas).toMatchObject([
      { etiqueta: 'Mercado · Caja', actual: 120, anterior: 100, diferencia: 20, porcentaje: 20 },
      { etiqueta: 'Nuevo · Ahorro', actual: 80, anterior: null, diferencia: null, porcentaje: null },
    ]);
    const dias = compararMovimientosDelExplorador(
      actual,
      previo,
      { medida: 'expense', dimension: 'date', secundaria: 'account' },
      ctx,
    );
    expect(dias.filas.find((fila) => fila.etiqueta.includes('Caja'))).toMatchObject({
      etiqueta: '2026-11-01 / 2026-10-02 · Caja',
      diferencia: 20,
    });
  });

  it('la referencia anterior tiene los mismos días naturales y no se solapa', () => {
    expect(referenciaEquivalente({ start: '2024-02-01', end: '2024-02-29' })).toEqual({
      start: '2024-01-03',
      end: '2024-01-31',
    });
    expect(referenciaEquivalente({ start: base, end: '2026-11-30' }, '2026-10-15')).toBeNull();
    expect(referenciaEquivalente({ start: base, end: '2026-11-30' }, '2026-02-30')).toBeNull();
  });

  it('abrir el panel solicita ambos rangos y muestra diferencia monetaria real con los filtros del Explorador', async () => {
    const m = montar();
    await vi.waitFor(() => expect(m.e.completos()).toBe(true));
    expect(m.consultas).not.toContain(anterior);
    const detalles = m.raiz.querySelector('[data-slot=comparacion-explorador-plegable]') as HTMLDetailsElement;
    detalles.querySelector('summary')?.click();
    await vi.waitFor(() => {
      m.cambios();
      expect(m.raiz.querySelector(tabla)).not.toBeNull();
    });
    expect(new Set(m.consultas)).toEqual(new Set([base, anterior]));
    const texto = () => m.raiz.querySelector(tabla)?.textContent ?? '';
    expect(texto()).toContain(m.store.money(-170000));
    expect(texto()).toContain(m.store.money(-90000));
    expect(texto()).toContain(m.store.money(-80000));
    expect(texto()).toMatch(/-88,9\s?%/);
    m.e.categoria.set('Mercado');
    m.cambios();
    expect(texto()).toContain(m.store.money(-130000));
    expect(texto()).not.toContain(m.store.money(-170000));
    m.e.busqueda.set('ninguna coincidencia');
    m.cambios();
    expect(texto()).toContain('—');
  });

  it('no produce un delta con una referencia incompleta', async () => {
    const m = montar({ parcial: true });
    await vi.waitFor(() => expect(m.e.completos()).toBe(true));
    m.raiz
      .querySelector<HTMLDetailsElement>('[data-slot=comparacion-explorador-plegable]')
      ?.querySelector('summary')
      ?.click();
    await vi.waitFor(() => {
      m.cambios();
      expect(m.raiz.textContent).toMatch(/Datos parciales/);
    });
    expect(m.raiz.querySelector(tabla)).toBeNull();
  });

  it('sin permiso de Movimientos no muestra el comparativo ni solicita el rango anterior', async () => {
    const m = montar({ permiso: false });
    await vi.waitFor(() => expect(m.e.completos()).toBe(true));
    m.cambios();
    expect(m.raiz.querySelector('[data-slot=comparacion-explorador-plegable]')).toBeNull();
    expect(m.consultas).not.toContain(anterior);
  });
});
