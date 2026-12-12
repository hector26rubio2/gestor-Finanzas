import { type Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/session';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { Pantalla } from '@ui/pantalla';
import { PeopleTabComponent } from './people-tab';

const dinero = (amount: string) => ({ amount, currency: 'COP' });

function obligacion(id: string, descripcion: string, cuotas: number | null, abonos: number) {
  return {
    id,
    counterparty: { id: 'ana', name: 'Ana' },
    direction: 2,
    currency: 'COP',
    openedOn: '2026-08-15',
    dueOn: null,
    description: descripcion,
    status: 1,
    totalOutstanding: dinero('150000'),
    interestPolicies: [],
    entries: [
      { type: 1, date: '2026-08-15', principalDelta: dinero('300000') },
      ...Array.from({ length: abonos }, (_, i) => ({
        type: 4,
        date: `2026-09-1${i}`,
        principalDelta: dinero('-50000'),
        note: null,
      })),
    ],
    terms: cuotas ? { product: 0, monthlyRate: 0, termMonths: cuotas, cardMode: null } : null,
  };
}

async function montar() {
  const transport = new TransportFalso()
    .responder('GET /api/v1/people/debt-positions', {
      body: [
        {
          counterparty: { id: 'ana', name: 'Ana' },
          receivable: dinero('0'),
          ownDebt: dinero('150000'),
          asOf: '2026-11-01',
        },
      ],
    })
    .responder('GET /api/v1/obligations', {
      body: [obligacion('con-cuotas', 'Préstamo', 6, 3), obligacion('sin-cuotas', 'Almuerzo', null, 0)],
    });
  const montado = pruebaRender(PeopleTabComponent, {
    session: sesionDe().conCapacidad(
      P.personas.ver,
      P.personas.deudas.listar,
      P.personas.obligaciones.listar,
      P.movimientos.pagos.crear,
    ),
    data: datosDe({
      people: [
        { id: 'ana', name: 'Ana', owed: 0, owing: 0 },
        { id: 'eva', name: 'Eva', owed: 0, owing: 0 },
      ],
    }),
    providers: [
      provideRouter([]) as unknown as Provider,
      { provide: Pantalla, useValue: { tamano: signal('compacto'), dispositivo: signal('movil') } },
    ],
    transport,
  });
  montado.store.organization.set({ id: 'o1', name: 'Personal' });
  montado.store.remoteState.set('ready');
  for (let i = 0; i < 4; i++) {
    montado.cambios();
    await montado.estable();
  }
  const raiz = montado.fixture.nativeElement as HTMLElement;
  raiz.querySelector<HTMLButtonElement>('[data-slot="fila-de-persona"]')?.click();
  montado.cambios();
  await montado.estable();
  montado.cambios();
  return { ...montado, raiz };
}

const ficha = () => document.body.querySelector<HTMLElement>('[data-slot="ficha-de-persona"]')!;
const tarjetas = () => [...ficha().querySelectorAll<HTMLElement>('[data-slot="deuda-de-persona"]')];

describe('ficha de persona móvil', () => {
  it('la columna de la ficha puede encogerse para que nada se salga del ancho de la hoja', async () => {
    await montar();
    expect(ficha().className).toContain('grid-cols-[minmax(0,1fr)]');
    expect(ficha().querySelector('dl')?.className).toContain('min-w-0');
  });

  it('el nombre se ve una sola vez: el título de la hoja es genérico', async () => {
    await montar();
    const hoja = document.body.querySelector('[data-slot="hoja-contenido"]')!;
    expect(hoja.querySelector('h2')?.textContent).not.toContain('Ana');
    expect(hoja.textContent?.match(/Ana/g)?.length).toBe(1);
  });

  it('los importes de las deudas llevan moneda', async () => {
    await montar();
    const texto = (ficha().textContent ?? '').replaceAll('\u00a0', ' ');
    expect(texto).toContain('COP 150.000');
    expect(texto).toContain('COP 300.000');
    expect(texto).toContain('2026-09-10 · COP 50.000');
  });

  it('con cuotas muestra el progreso y las filas de cuota; sin cuotas las oculta', async () => {
    await montar();
    const [conCuotas, sinCuotas] = tarjetas();
    expect(conCuotas.querySelector('[role="progressbar"]')?.getAttribute('aria-label')).toBe('3 de 6 pagadas');
    expect(conCuotas.textContent).toContain('N.º de cuota');
    expect(sinCuotas.querySelector('[role="progressbar"]')).toBeNull();
    expect(sinCuotas.textContent).not.toContain('N.º de cuota');
    expect(sinCuotas.textContent).not.toMatch(/Cuota(?!s)/);
    expect(sinCuotas.textContent).toContain('Valor');
  });

  it('abonar es un botón pequeño de contorno, no a todo el ancho', async () => {
    await montar();
    const boton = tarjetas()[0].querySelector<HTMLElement>('[data-slot="abonar-deuda"]')!;
    expect(boton.className).not.toContain('w-full');
    expect(boton.className).toContain('min-h-11');
    expect(boton.className).toContain('h-8');
  });

  it('una persona sin saldo dice «Al día» y su importe va atenuado', async () => {
    const { raiz } = await montar();
    const filas = [...raiz.querySelectorAll<HTMLElement>('[data-slot="fila-de-persona"]')];
    const eva = filas.find((fila) => fila.textContent?.includes('Eva'))!;
    expect(eva.textContent).toContain('Al día');
    expect(eva.querySelector('strong.tabular-nums')?.className).toContain('text-muted-foreground');
    const ana = filas.find((fila) => fila.textContent?.includes('Ana'))!;
    expect(ana.textContent).toContain('Le debo');
  });
});
