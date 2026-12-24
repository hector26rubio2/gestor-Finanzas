import { provideRouter } from '@angular/router';
import { getDebugNode, type Provider } from '@angular/core';
import { BrnTooltip } from '@spartan-ng/brain/tooltip';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { P } from '@core/modelo';
import { MovementKind } from '@core/utils/movement-kinds';
import { datosDe } from '@testing/datos-de-prueba';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { CalendarTabComponent } from './calendar-tab';

const EFECTIVO = {
  id: 'efectivo',
  name: 'Efectivo',
  type: 'cash' as const,
  currency: 'COP',
  openingBalance: 1_000_000,
};

const ARRIENDO = {
  id: 'rec-a',
  name: 'Arriendo',
  kind: 1,
  movementTemplate: MovementKind.expense,
  amount: { amount: '300000', currency: 'COP' },
  target: {},
  sourceAccount: null,
  destinationAccount: null,
  schedule: { frequency: 3, interval: 1, start: '2026-01-20', end: null, dayOfMonth: 20, dayOfWeek: null },
  isActive: true,
  nextOccurrence: '2026-11-20',
  materializedOccurrences: [],
  createdAt: '2026-01-01T00:00:00Z',
};

const proveedores: Provider[] = [provideRouter([]) as unknown as Provider, pantallaDe('expandido')];

async function montar() {
  const transport = new TransportFalso()
    .responder(/^POST \/api\/v1\/movements\/search/, { body: { items: [], hasNext: false } })
    .responder('GET /api/v1/recurrences/inactive', { body: [] })
    .responder('GET /api/v1/recurrences', { body: [ARRIENDO] })
    .responder('GET /api/v1/calendar/projected', {
      body: [
        {
          recurrence: { id: 'rec-a', name: 'Arriendo' },
          occurrence: '2026-11-20',
          amount: ARRIENDO.amount,
          kind: 1,
        },
      ],
    });
  const montado = pruebaRender(CalendarTabComponent, {
    session: sesionDe().conCapacidad(P.calendario.ver, P.calendario.recurrencias.listar),
    data: datosDe({ accounts: [EFECTIVO] }),
    providers: proveedores,
    transport,
  });
  montado.cambios();
  await montado.estable();
  montado.cambios();
  return { ...montado, transport };
}

const diaVisible = (raiz: HTMLElement, dia: string) =>
  [...raiz.querySelectorAll<HTMLElement>('[data-slot="calendar-day"]')].find(
    (boton) => boton.querySelector('b')?.textContent?.trim() === dia && !boton.className.includes('text-muted'),
  );

const celdaDeSaldo = (raiz: HTMLElement, dia: string) =>
  diaVisible(raiz, dia)?.querySelector('[data-slot=calendar-balance]');

function saldoDe(raiz: HTMLElement, dia: string): string | undefined {
  const celda = celdaDeSaldo(raiz, dia) ?? diaVisible(raiz, dia);
  if (!celda) return undefined;
  const texto = getDebugNode(celda)?.injector.get(BrnTooltip, null)?.brnTooltip();
  return typeof texto === 'string' ? texto.replace(/\s+/g, ' ').trim() : undefined;
}
describe('calendario, saldo proyectado día a día', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 9, 12));
  });
  afterEach(() => vi.useRealTimers());

  it('muestra disponible previsto solo al cambiar o elegir el día; conserva el valor exacto en tooltip', async () => {
    const { fixture } = await montar();

    const raiz = fixture.nativeElement as HTMLElement;
    expect(celdaDeSaldo(raiz, '9')?.hasAttribute('title')).toBe(false);
    expect(saldoDe(raiz, '9')).toContain('1.000.000');
    expect(saldoDe(raiz, '19')).toContain('1.000.000');
    expect(saldoDe(raiz, '20')).toContain('700.000');
    expect(saldoDe(raiz, '30')).toContain('700.000');
    expect(celdaDeSaldo(raiz, '9')?.classList.contains('text-foreground')).toBe(true);
    expect(celdaDeSaldo(raiz, '20')?.classList.contains('text-muted-foreground')).toBe(true);
    expect(celdaDeSaldo(raiz, '9')).not.toBeNull();
    expect(celdaDeSaldo(raiz, '19')).toBeNull();
    expect(celdaDeSaldo(raiz, '20')).not.toBeNull();
    expect(celdaDeSaldo(raiz, '30')).toBeNull();
  });

  it('en la celda el saldo va compacto para que quepa', async () => {
    const { fixture } = await montar();

    const celda = (fixture.nativeElement as HTMLElement).querySelector('[data-slot="calendar-balance"]');
    expect(celda?.textContent?.replace(/\s+/g, ' ').trim()).toMatch(/^1\sM$/);
  });

  it('un saldo previsto de cero también se muestra', async () => {
    const { fixture, store, cambios } = await montar();
    store.data.update((datos) => ({ ...datos, accounts: [{ ...EFECTIVO, openingBalance: 300_000 }] }));
    cambios();

    expect(saldoDe(fixture.nativeElement as HTMLElement, '20')).toMatch(/(^|\D)0(\D|$)/);
  });

  it('los días pasados no muestran saldo proyectado', async () => {
    const { fixture } = await montar();

    expect(celdaDeSaldo(fixture.nativeElement as HTMLElement, '5')).toBeNull();
    expect(saldoDe(fixture.nativeElement as HTMLElement, '5') ?? '').toBe('');
  });

  it('al ver un mes futuro pide las proyecciones desde hoy para acumular bien', async () => {
    const { component, transport, cambios, estable } = await montar();

    component.fachada.shiftCalendar(1);
    cambios();
    await estable();

    const peticion = transport.peticiones.filter((p) => p.path === '/api/v1/calendar/projected').at(-1);
    expect(peticion?.params).toEqual({ from: '2026-11-09', to: '2027-01-31' });
  });
});
