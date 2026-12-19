import { provideRouter } from '@angular/router';
import { type Provider } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { P } from '@core/modelo';
import { datosDe } from '@testing/datos-de-prueba';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { CalendarTabComponent } from './calendar-tab';

const VISA = {
  id: 'visa',
  name: 'Visa Oro',
  type: 'credit' as const,
  currency: 'COP',
  openingBalance: 0,
  cutDay: 15,
  dueDay: 5,
};

const PRESTAMO = {
  id: 'ob1',
  counterparty: { id: 'p1', name: 'Juan' },
  direction: 2,
  currency: 'COP',
  openedOn: '2026-10-20',
  dueOn: null,
  description: null,
  status: 1,
  totalOutstanding: { amount: '3000', currency: 'COP' },
  entries: [{ type: 1, date: '2026-10-20', principalDelta: { amount: '3000', currency: 'COP' } }],
  terms: { product: 1, monthlyRate: 0, termMonths: 3, cardMode: null },
  interestPolicies: [],
};

async function montar() {
  const transport = new TransportFalso()
    .responder(/^POST \/api\/v1\/movements\/search/, { body: { items: [], hasNext: false } })
    .responder('GET /api/v1/recurrences/inactive', { body: [] })
    .responder('GET /api/v1/recurrences', { body: [] })
    .responder('GET /api/v1/obligations', { body: [PRESTAMO] })
    .responder('GET /api/v1/calendar/projected', { body: [] });
  const montado = pruebaRender(CalendarTabComponent, {
    session: sesionDe().conCapacidad(
      P.calendario.ver,
      P.calendario.recurrencias.listar,
      P.personas.obligaciones.listar,
    ),
    data: datosDe({ accounts: [VISA] }),
    providers: [provideRouter([]) as unknown as Provider, pantallaDe('expandido')],
    transport,
  });
  montado.store.organization.set({ id: 'o1', name: 'Personal' });
  montado.store.remoteState.set('ready');
  montado.cambios();
  await montado.estable();
  montado.cambios();
  return montado;
}

describe('calendario, compromisos del día', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 9, 12));
  });
  afterEach(() => vi.useRealTimers());

  it('la vista de día lista el corte de la tarjeta bajo su título', async () => {
    const { fixture, component, cambios, estable } = await montar();

    component.fachada.setCalendarView('day');
    component.fachada.irAFecha('2026-11-15');
    cambios();
    await estable();
    cambios();

    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('[data-slot="compromisos-titulo"]')?.textContent).toContain('Compromisos del día');
    expect(raiz.querySelector('[data-slot="calendar-card-date"]')?.textContent).toContain('Corte · Visa Oro');
  });

  it('las cuotas de un préstamo cuentan como compromiso de su día', async () => {
    const { component } = await montar();

    const cuotas = component.fachada.compromisosDe('2026-11-20');

    expect(cuotas.map((c) => c.compromiso.tipo)).toEqual(['cuota-obligacion']);
    expect(cuotas[0].titulo).toBe('Cuota · Juan · 1 de 3');
  });

  it('abre el movimiento confirmado del recurrente y no el de otro compromiso', async () => {
    const { component, store } = await montar();
    const base = {
      id: 'm1',
      date: '2026-11-15',
      description: 'Servicio',
      accountId: 'cuenta',
      category: 'Servicios',
      kind: 'expense' as const,
      amount: -100,
      status: 'confirmed' as const,
    };
    vi.spyOn(component.fachada, 'movimientosDe').mockReturnValue([
      { ...base, id: 'otro', recurrenceId: 'otro-recurrente' },
      { ...base, id: 'anulado', recurrenceId: 'r1', anulado: true },
      { ...base, recurrenceId: 'r1' },
    ]);
    component.fachada.inspeccionarCompromiso({
      id: 'recurrente:r1:2026-11-15',
      origenId: 'r1',
      fecha: '2026-11-15',
      tipo: 'recurrente',
      estado: 'pagado',
      titulo: 'Servicio',
      monto: 100,
      moneda: 'COP',
      cuentaId: 'cuenta',
    });
    expect(store.inspector()).toEqual({ type: 'movement', id: 'm1' });
  });
});
