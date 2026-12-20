import { type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import type { ApiMovement } from '@core/api/ledger.api';
import { P } from '@core/modelo';
import { CashFlow, EconomicEffect, MovementKind } from '@core/utils/movement-kinds';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { describe, expect, it, vi } from 'vitest';
import { pruebaConFachada } from './prueba-con-fachada';

const vacia = { items: [], page: 1, size: 100, total: 0, hasNext: false };
const importe = (amount: string) => ({ amount, currency: 'COP' });

function apiMovimiento(id: string, date: string, category: string, amount: string, recurrencia?: string): ApiMovement {
  return {
    id,
    date,
    kind: MovementKind.expense,
    effect: EconomicEffect.expense,
    flow: CashFlow.outflow,
    amount: { base: importe(amount), original: importe(amount), rate: '1', rateAsOf: date },
    links: { account: 'cuenta', category, ...(recurrencia ? { recurrence: recurrencia } : {}) },
    linkNames: { category: { id: category, name: 'Mercado' } },
    origin: 0,
    description: id,
    createdAt: date + 'T12:00:00Z',
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
  } as ApiMovement;
}

function montar(opciones: { detalle?: boolean; parcial?: boolean; permisos?: string[] } = {}) {
  let rangoActual: string;
  const llamadas: string[] = [];
  const transport = new TransportFalso()
    .responder('POST /api/v1/movements/search', ({ body }) => {
      const rango = (body as { filter: { range: { start: string } } }).filter.range;
      rangoActual ??= rango.start;
      llamadas.push(rango.start);
      const items =
        rango.start === rangoActual
          ? [
              apiMovimiento('actual', rango.start, 'cat-uno', '80', 'rec-a'),
              apiMovimiento('nueva', rango.start, 'cat-dos', '10'),
            ]
          : rango.start === '2024-09-01'
            ? [apiMovimiento('referencia-b', rango.start, 'cat-uno', '25', 'rec-a')]
            : [apiMovimiento('anterior', rango.start, 'cat-uno', '40', 'rec-a')];
      return {
        body: { ...vacia, items, total: items.length + (opciones.parcial && rango.start !== rangoActual ? 1 : 0) },
      };
    })
    .responder('GET /api/v1/reports/saved', { body: [] });
  const permisos = opciones.permisos ?? [P.reportes.comparativo.ver, P.reportes.categorias.ver, P.reportes.exportar];
  const sesión = sesionDe()
    .sinCapacidades()
    .conCapacidad(P.reportes.ver, ...permisos);
  if (opciones.detalle) sesión.conCapacidad(P.movimientos.ver);
  const montaje = pruebaConFachada({
    session: sesión,
    transport,
    providers: [provideRouter([]) as unknown as Provider],
  });
  montaje.cambios();
  return { ...montaje, f: montaje.component, llamadas };
}

describe('Reportes: comparación del libro en la fachada', () => {
  it('sólo carga el rango base mientras no haya comparación y después separa categorías por ID real', async () => {
    const { f, cambios, llamadas } = montar({ detalle: true });
    await vi.waitFor(() => {
      cambios();
      expect(f.coberturaCompleta()).toBe(true);
    });
    expect(new Set(llamadas).size).toBe(1);
    expect(f.comparacion()).toBeNull();
    f.comparacionModo.set('anterior');
    await vi.waitFor(() => {
      cambios();
      expect(f.comparacion()?.estado).toBe('lista');
    });
    expect(new Set(llamadas).size).toBe(2);
    expect(f.comparacion()?.gastos).toEqual({ actual: 90, anterior: 40, diferencia: 50, porcentaje: 125 });
    expect(f.comparacion()?.categorias.map((c) => [c.id, c.diferencia])).toEqual([
      ['cat-uno', 40],
      ['cat-dos', 10],
    ]);
    expect(f.comparacion()?.recurrente?.diferencia).toBe(40);
    expect(f.comparacion()?.sinVinculo?.diferencia).toBe(10);
    expect(f.movimientosDeComparacion().map((movimiento) => movimiento.id)).toEqual(['anterior']);
    expect(f.movimientosApiDeComparacion()?.map((movimiento) => movimiento.links.category)).toEqual(['cat-uno']);
  });

  it('un rango parcial del servidor no publica deltas ni filtra filas al detalle', async () => {
    const { f, cambios } = montar({ parcial: true, detalle: true });
    f.comparacionModo.set('anterior');
    await vi.waitFor(() => {
      cambios();
      expect(f.comparacion()?.estado).toBe('incompleta');
    });
    expect(f.comparacion()?.gastos).toBeNull();
    expect(f.comparacion()?.categorias).toEqual([]);
    expect(f.movimientosDeComparacion()).toEqual([]);
    expect(f.movimientosApiDeComparacion()).toBeNull();
    expect(f.exportacionBloqueada()).toBe(false);
  });

  it('el permiso comparativo no concede detalle ni categorías', async () => {
    const { f, cambios } = montar({ permisos: [P.reportes.comparativo.ver] });
    f.comparacionModo.set('anioAnterior');
    await vi.waitFor(() => {
      cambios();
      expect(f.comparacion()?.estado).toBe('lista');
    });
    expect(f.comparacion()?.gastos?.diferencia).toBe(50);
    expect(f.comparacion()?.categorias).toEqual([]);
    expect(f.comparacion()?.recurrencias).toEqual([]);
    expect(f.movimientosDeComparacion()).toEqual([]);
    expect(f.movimientosApiDeComparacion()).toBeNull();
  });

  it('no envía peticiones para comparar si no tiene permiso de comparativo ni categorías', async () => {
    const { f, cambios, llamadas } = montar({ permisos: [] });
    f.comparacionModo.set('anterior');
    await vi.waitFor(() => {
      cambios();
      expect(f.coberturaCompleta()).toBe(true);
    });
    expect(f.comparacionDisponible()).toBe(false);
    expect(f.comparacion()).toBeNull();
    expect(new Set(llamadas).size).toBe(1);
  });
  it('conserva dos referencias independientes y no filtra movimientos cruzados entre ellas', async () => {
    const { f, cambios } = montar({ detalle: true });
    await vi.waitFor(() => {
      cambios();
      expect(f.coberturaCompleta()).toBe(true);
    });
    f.mesReferencia.set('2024-10');
    f.mesReferenciaAdicional.set('2024-09');
    f.comparacionModo.set('personalizado');
    await vi.waitFor(() => {
      cambios();
      expect(f.comparacion()?.gastos?.anterior).toBe(40);
      expect(f.comparacionAdicional()?.gastos?.anterior).toBe(25);
    });
    expect(f.movimientosDeComparacion().map(({ id }) => id)).toEqual(['anterior']);
    expect(f.movimientosDeComparacionAdicional().map(({ id }) => id)).toEqual(['referencia-b']);
    f.mesReferenciaAdicional.set('2024-10');
    cambios();
    expect(f.comparacionAdicional()).toBeNull();
  });
});
