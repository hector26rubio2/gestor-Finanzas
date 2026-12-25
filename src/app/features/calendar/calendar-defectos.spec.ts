import { type Provider, getDebugNode } from '@angular/core';
import { provideRouter } from '@angular/router';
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

const recurrente = (kind: number) => ({
  id: 'rec-1',
  name: 'Fijo',
  kind: 2,
  movementTemplate: kind,
  amount: { amount: '900000', currency: 'COP' },
  target: {},
  sourceAccount: 'cuenta-1',
  destinationAccount: null,
  schedule: { frequency: 3, interval: 1, start: '2026-01-05', end: null, dayOfMonth: 5, dayOfWeek: null },
  isActive: true,
  nextOccurrence: '2026-11-09',
  materializedOccurrences: [],
  createdAt: '2026-01-01T00:00:00Z',
});

const ocurrencia = (occurrence: string) => ({
  recurrence: { id: 'rec-1', name: 'Fijo' },
  occurrence,
  amount: { amount: '900000', currency: 'COP' },
  kind: 2,
});

interface Montaje {
  tamano?: 'compacto' | 'expandido';
  fechas?: readonly string[];
  clase?: number;
  data?: Parameters<typeof datosDe>[0];
  compras?: readonly unknown[];
}

async function montar({
  tamano = 'compacto',
  fechas = [],
  clase = MovementKind.expense,
  data = {},
  compras = [],
}: Montaje) {
  const transport = new TransportFalso()
    .responder(/^POST \/api\/v1\/movements\/search/, { body: { items: compras, hasNext: false } })
    .responder('GET /api/v1/calendar/projected', { body: fechas.map(ocurrencia) })
    .responder('GET /api/v1/recurrences/inactive', { body: [] })
    .responder('GET /api/v1/recurrences', { body: [recurrente(clase)] });
  const montado = pruebaRender(CalendarTabComponent, {
    session: sesionDe().conCapacidad(
      P.movimientos.ver,
      P.calendario.ver,
      P.calendario.recurrencias.listar,
      P.calendario.proyecciones.crear,
    ),
    data: datosDe(data),
    providers: [provideRouter([]) as unknown as Provider, pantallaDe(tamano)],
    transport,
  });
  montado.store.organization.set({ id: 'org-1', name: 'Organización' });
  montado.store.remoteState.set('ready');
  const asentar = async () => {
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      montado.cambios();
      await montado.estable();
    }
    montado.cambios();
  };
  await asentar();
  return { ...montado, transport, asentar, raiz: montado.fixture.nativeElement as HTMLElement };
}

const seccion = (raiz: HTMLElement, tour: string) => raiz.querySelector<HTMLElement>(`[data-tour="${tour}"]`)!;
const filas = (raiz: HTMLElement) => raiz.querySelectorAll('[data-slot="agenda-item"]').length;

describe('calendario, defectos confirmados', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 9, 12));
  });
  afterEach(() => vi.useRealTimers());

  it('"+N más" es un botón que despliega y vuelve a plegar la lista', async () => {
    const fechas = ['01', '02', '03', '04', '05'].map((dia) => '2026-11-' + dia);
    const { raiz, cambios } = await montar({ fechas });
    const pendientes = seccion(raiz, 'calendario-pendientes');
    const boton = () => pendientes.querySelector<HTMLButtonElement>('button[data-slot="ver-mas-de-agenda"]')!;

    expect(filas(pendientes)).toBe(3);
    expect(boton().getAttribute('aria-expanded')).toBe('false');
    expect(boton().className).toContain('min-h-11');

    boton().click();
    cambios();
    expect(filas(pendientes)).toBe(5);
    expect(boton().getAttribute('aria-expanded')).toBe('true');

    boton().click();
    cambios();
    expect(filas(pendientes)).toBe(3);
  });

  it('un recurrente de hoy abre su confirmación al tocarlo en los compromisos', async () => {
    const { component, asentar } = await montar({ fechas: ['2026-11-09'] });
    const hoy = component.fachada.proximosSieteDias().find((item) => item.compromiso.tipo === 'recurrente')!;

    component.fachada.inspeccionarCompromiso(hoy.compromiso);
    await asentar();

    expect(document.body.querySelector('[data-slot="confirmar-recurrente"]')).not.toBeNull();
  });

  it('un ingreso recurrente pendiente se muestra como ingreso, con signo más', async () => {
    const { raiz } = await montar({ fechas: ['2026-11-05'], clase: MovementKind.income });

    const importe = seccion(raiz, 'calendario-pendientes').querySelector('[data-slot="agenda-item"] b')!;

    expect(importe.textContent?.trim().startsWith('+')).toBe(true);
    expect(importe.classList).toContain('text-success');
    expect(importe.classList).not.toContain('text-destructive');
  });

  it('un recurrente de una fecha futura muestra su fecha pero no se puede confirmar', async () => {
    const { raiz, component, transport } = await montar({ fechas: ['2026-11-20'] });
    const boton = raiz.querySelector<HTMLButtonElement>('[data-tour="calendario-materializar"]')!;

    expect(boton.disabled).toBe(true);
    expect(boton.textContent).toContain('20');
    expect(boton.querySelector('[data-slot="confirmable-desde"]')).not.toBeNull();
    await expect(component.fachada.materialize(ocurrencia('2026-11-20'))).resolves.toBe(false);
    expect(transport.peticiones.some((p) => p.path.endsWith('/materializations'))).toBe(false);
  });

  it('la celda del mes no duplica el signo cuando el gasto del día es negativo', async () => {
    const { raiz } = await montar({
      tamano: 'expandido',
      data: {
        movements: [
          {
            id: 'devolucion',
            date: '2026-11-04',
            description: 'Devolución',
            accountId: 'cuenta-1',
            category: 'Mercado',
            kind: 'expense',
            effect: 'expense',
            amount: 13316,
            status: 'confirmed',
          },
        ],
      },
    });
    const textos = [...raiz.querySelectorAll('[data-slot="importe-gastos"]')].map((nodo) => {
      const tooltip = getDebugNode(nodo)?.injector.get(BrnTooltip, null)?.brnTooltip();
      return `${nodo.textContent} ${typeof tooltip === 'string' ? tooltip : ''}`;
    });

    expect(textos.length).toBeGreaterThan(0);
    for (const texto of textos) {
      expect(texto).toContain('+');
      expect(texto).not.toMatch(/−\s*-|-\$|−\$/);
    }
  });

  it('el pago de una tarjeta vale la cuota del mes, no toda la deuda', async () => {
    const { component } = await montar({
      data: {
        accounts: [
          {
            id: 't1',
            name: 'Visa',
            type: 'credit',
            currency: 'COP',
            openingBalance: 0,
            limit: 5_000_000,
            cutDay: 15,
            dueDay: 20,
            annualRate: 0,
          },
        ],
        movements: [
          {
            id: 'compra',
            date: '2026-11-02',
            description: 'Televisor',
            accountId: 't1',
            category: 'Hogar',
            kind: 'expense',
            amount: -300000,
            installmentTotal: 3,
            status: 'confirmed',
          },
        ],
      },
      compras: [
        {
          id: 'compra',
          date: '2026-11-02',
          kind: MovementKind.cardPurchase,
          effect: 2,
          flow: 0,
          amount: {
            original: { amount: '300000', currency: 'COP' },
            base: { amount: '300000', currency: 'COP' },
            rate: '1',
          },
          links: { card: 't1' },
          linkNames: {},
          origin: 0,
          description: 'Televisor',
          createdAt: '2026-11-02T00:00:00Z',
          installments: 3,
          paidInstallments: 0,
        },
      ],
    });

    const pago = component.fachada.compromisosDe('2026-11-20').find((c) => c.compromiso.tipo === 'pago-tarjeta')!;

    expect(pago.compromiso.monto).toBe(100000);
  });
});
