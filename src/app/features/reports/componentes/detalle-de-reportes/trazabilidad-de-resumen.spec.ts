import { signal } from '@angular/core';
import { FinanceApiClient, type ApiMovement } from '@core/api';
import { P } from '@core/modelo';
import { AppStore, type Movement } from '@core/state';
import { CashFlow, EconomicEffect, MovementKind, MovementKindCatalog } from '@core/utils/movement-kinds';
import { pruebaRender } from '@testing/prueba-render';
import { of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ReportsFachada } from '../../reports.fachada';
import { TrazabilidadDeResumenComponent, type SeleccionDeResumen } from './trazabilidad-de-resumen';

const ID = 'detalle-1';
const gasto: Movement = {
  id: ID,
  amount: -75,
  date: '2026-12-19',
  kind: 'expense',
  description: 'Mercado sintético',
  category: 'Hogar',
  status: 'confirmed',
  accountId: 'a',
};
const transferencia: Movement = {
  ...gasto,
  id: 'traslado',
  amount: 100,
  effect: 'neutral',
  description: 'Traslado sintético',
};
const remoto: ApiMovement = {
  id: ID,
  date: gasto.date,
  kind: MovementKind.expense,
  effect: EconomicEffect.expense,
  flow: CashFlow.none,
  amount: {
    original: { amount: '75', currency: 'COP' },
    base: { amount: '75', currency: 'COP' },
    rate: '1',
    rateAsOf: gasto.date,
  },
  links: {},
  linkNames: {},
  origin: 0,
  description: gasto.description,
  createdAt: gasto.date + 'T12:00:00Z',
  reversalOf: null,
  reversedBy: null,
  purchaseApr: null,
};
const seleccion: SeleccionDeResumen = { tipo: 'periodo', clave: '', etiqueta: 'Periodo ficticio' };

function montar(conPermiso = true, recargar = vi.fn(() => of(remoto)), cargados: readonly Movement[] = []) {
  const permiso = signal(conPermiso);
  const org = signal({ id: 'demo' });
  const inspeccion = signal<{ type: string; id: string } | null>(null);
  const inspect = vi.fn((type: string, id: string) => inspeccion.set({ type, id }));
  const recordar = vi.fn();
  const toast = signal<string | null>(null);
  const fachada = {
    can: () => permiso(),
    P,
    parcial: signal(false),
    comparacion: signal(null),
    reportMovements: signal([gasto, transferencia]),
    reportApiMovements: signal(null),
    dinero: String,
  };
  const prueba = pruebaRender(TrazabilidadDeResumenComponent, {
    providers: [
      { provide: ReportsFachada, useValue: fachada },
      {
        provide: AppStore,
        useValue: {
          organization: org,
          inspect,
          inspector: inspeccion,
          toast,
          kindCatalog: () => new MovementKindCatalog([]),
          movimiento: (id: string) => cargados.find((m) => m.id === id),
          recordarMovimientos: recordar,
        },
      },
      { provide: FinanceApiClient, useValue: { movement: recargar } },
    ],
  });
  prueba.fixture.componentRef.setInput('seleccion', seleccion);
  prueba.cambios();
  const el = prueba.fixture.nativeElement as HTMLElement;
  const botones = () => [...el.querySelectorAll<HTMLButtonElement>('[data-slot="reports-trace-open-movement"]')];
  return { ...prueba, botones, permiso, org, inspect, recordar, recargar, toast, el };
}

describe('detalle de movimientos en Ultrawide desde la tabla de trazabilidad', () => {
  it('consulta el ID de una fila histórica no cargada y abre el Inspector con su detalle', async () => {
    const p = montar();
    p.botones()[0].click();
    await p.estable();
    expect(p.recargar).toHaveBeenCalledExactlyOnceWith(ID);
    expect(p.recordar).toHaveBeenCalledOnce();
    expect(p.inspect).toHaveBeenCalledExactlyOnceWith('movement', ID);
  });

  it('muestra los traspasos en el periodo, sin tratarlos como ingreso o gasto ni sumarlos a las trazas', () => {
    const p = montar(
      true,
      vi.fn(() => of(remoto)),
      [transferencia],
    );
    expect(p.botones()).toHaveLength(2);
    const boton = p.botones().find((b) => b.textContent?.includes('Traslado sintético'))!;
    expect(boton.getAttribute('aria-label')).toContain('Traslado sintético');
    expect([...boton.closest('tr')!.querySelectorAll('td')].slice(1).map((td) => td.textContent?.trim())).toEqual([
      '0',
      '0',
    ]);
    boton.click();
    expect(p.recargar).not.toHaveBeenCalled();
    expect(p.inspect).toHaveBeenCalledExactlyOnceWith('movement', transferencia.id);
    p.fixture.componentRef.setInput('seleccion', { tipo: 'mes', clave: '2026-12', etiqueta: 'Diciembre' });
    p.cambios();
    expect(p.botones()).toHaveLength(1);
  });

  it('sin permiso no muestra acción ni pide el detalle', () => {
    const p = montar(false);
    expect(p.botones()).toHaveLength(0);
    expect(p.recargar).not.toHaveBeenCalled();
    expect(p.inspect).not.toHaveBeenCalled();
  });

  it('no guarda ni abre una respuesta tardía al cambiar de organización', async () => {
    const respuesta = new Subject<ApiMovement>();
    const p = montar(
      true,
      vi.fn(() => respuesta),
    );
    p.botones()[0].click();
    p.org.set({ id: 'otra' });
    respuesta.next(remoto);
    await p.estable();
    expect(p.recordar).not.toHaveBeenCalled();
    expect(p.inspect).not.toHaveBeenCalled();
  });

  it('un detalle no disponible no abre una ficha falsa y avisa', async () => {
    const p = montar(
      true,
      vi.fn(() => throwError(() => new Error('No disponible'))),
    );
    p.botones()[0].click();
    await p.estable();
    expect(p.inspect).not.toHaveBeenCalled();
    expect(p.toast()).toBeTruthy();
  });
});
