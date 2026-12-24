import { type Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import type { Account, Movement } from '@core/state';
import { todayIso } from '@core/utils/dates';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { Dispositivo, Pantalla, TamanoDePantalla, orientacionDe } from '@ui/pantalla';
import { AccountsTabComponent } from './accounts-tab';

const CUENTAS: Account[] = [
  { id: 'a', name: 'Ahorros Uno', type: 'savings', currency: 'COP', openingBalance: 500000, institution: 'Banco Uno' },
  { id: 'b', name: 'Efectivo', type: 'cash', currency: 'COP', openingBalance: 80000 },
  { id: 'v', name: 'Visa Oro', type: 'credit', currency: 'COP', openingBalance: 0, limit: 1000000, lastFour: '4242' },
];

const MOVIMIENTOS = (hoy: string): Movement[] => [
  {
    id: 'm1',
    date: hoy,
    description: 'Mercado',
    accountId: 'a',
    category: 'Mercado',
    kind: 'expense',
    amount: -30000,
    status: 'confirmed',
  },
];

async function montar(
  tamano: TamanoDePantalla,
  dispositivo: Dispositivo,
  apaisado = false,
  abonoAbierto = false,
  permisos: readonly string[] = [],
) {
  const montado = pruebaRender(AccountsTabComponent, {
    session: sesionDe()
      .sinCapacidades()
      .conCapacidad(P.cuentas.ver, P.movimientos.ver, ...permisos),
    data: datosDe({ accounts: CUENTAS, movements: MOVIMIENTOS(todayIso()) }),
    providers: [
      provideRouter([]) as unknown as Provider,
      {
        provide: Pantalla,
        useValue: {
          tamano: signal(tamano),
          dispositivo: signal(dispositivo),
          orientacion: signal(orientacionDe(tamano, apaisado)),
        },
      },
    ],
  });
  if (abonoAbierto) {
    montado.store.inspect('card', 'v');
    montado.store.cardPaymentMode.set(true);
  }
  montado.cambios();
  await montado.estable();
  montado.cambios();
  const raiz = montado.fixture.nativeElement as HTMLElement;
  return { ...montado, raiz, hay: (slot: string) => raiz.querySelector(`[data-slot="${slot}"]`) !== null };
}

const boton = (raiz: Element, slot: string) => raiz.querySelector<HTMLButtonElement>(`[data-slot="${slot}"]`);
const filas = (raiz: Element) => [
  ...raiz.querySelectorAll<HTMLButtonElement>('[data-slot="lista-de-cuentas"] [data-slot="seleccionar-tarjeta"]'),
];

describe('Cuentas por dispositivo', () => {
  it('móvil: disponible, deuda y una lista de cuentas y tarjetas sin carruseles ni detalle fijo', async () => {
    const { raiz, hay } = await montar('compacto', 'movil');

    expect(hay('cuentas-movil')).toBe(true);
    expect(raiz.querySelector('[data-slot="saldo-total"]')?.textContent).toContain('Disponible en 2 cuentas');
    expect(raiz.querySelector('[data-slot="saldo-total"]')?.textContent).toContain('Deuda en tarjetas');
    expect(filas(raiz).map((fila) => fila.querySelector('[data-slot="nombre-de-cuenta"]')?.textContent)).toEqual([
      'Ahorros Uno',
      'Efectivo',
      'Visa Oro',
    ]);
    expect(filas(raiz)[2].textContent).toContain('4242');
    expect(filas(raiz)[2].textContent).toContain('Cupo disponible');
    expect(raiz.querySelector('fin-carrusel-paginas')).toBeNull();
    expect(raiz.querySelector('app-cuentas-detalle')).toBeNull();
  });

  it.each([
    ['compacto', 'movil'],
    ['medio', 'tableta'],
  ] as const)('%s: tocar una cuenta abre su ficha y no marca selección', async (tamano, dispositivo) => {
    const { raiz, cambios, store } = await montar(tamano, dispositivo);

    expect(filas(raiz)[2].hasAttribute('aria-pressed')).toBe(false);
    filas(raiz)[2].click();
    cambios();

    expect(store.inspector()).toMatchObject({ type: 'card', id: 'v' });
  });

  it('entrar no cierra un abono abierto por atajo', async () => {
    const { store } = await montar('amplio', 'tableta', true, true);

    expect(store.accountFilter()).toBe('a');
    expect(store.inspector()).toEqual({ type: 'card', id: 'v' });
    expect(store.cardPaymentMode()).toBe(true);
  });

  it.each([
    ['amplio', 'tableta', true],
    ['expandido', 'escritorio', false],
    ['ultra', 'ultra', false],
  ] as const)('%s %s: elegir en la lista cambia el detalle de al lado', async (tamano, dispositivo, apaisado) => {
    const { raiz, cambios, store } = await montar(tamano, dispositivo, apaisado);
    const zona = raiz.querySelector('[data-slot="zona-detalle"]')!;

    expect(zona.querySelector('[data-slot="ficha-de-cuenta"]')?.textContent).toContain('Ahorros Uno');
    filas(raiz)[2].click();
    cambios();

    expect(store.accountFilter()).toBe('v');
    expect(store.inspector()).toBeNull();
    expect(filas(raiz)[2].getAttribute('aria-pressed')).toBe('true');
    expect(zona.querySelector('[data-slot="ficha-de-cuenta"]')?.textContent).toContain('Visa Oro');
    boton(zona, 'ver-extracto')!.click();
    cambios();
    expect(store.inspector()).toMatchObject({ type: 'card', id: 'v' });
  });

  it('las cuatro cifras resumen disponible, deuda, cupo y próximo pago', async () => {
    const { raiz } = await montar('expandido', 'escritorio');
    const resumen = raiz.querySelector('[data-slot="saldo-total"]')!;

    expect(resumen.querySelectorAll('[data-slot="cifra"]')).toHaveLength(4);
    expect(resumen.textContent).toContain('2 cuentas activas');
    expect(resumen.textContent).toMatch(/De \$\s*1\.000\.000/);
    expect(resumen.textContent).toContain('Ninguna tarjeta con deuda');
  });

  it('ultra añade el contexto con la distribución del disponible', async () => {
    const { hay } = await montar('ultra', 'ultra');

    expect(hay('distribucion-del-disponible')).toBe(true);
    expect(hay('graficas')).toBe(true);
  });

  it('sin permisos de escritura no ofrece crear, editar ni abonar', async () => {
    const { raiz, hay } = await montar('expandido', 'escritorio');

    expect(hay('agregar-cuenta')).toBe(false);
    expect(hay('agregar-tarjeta')).toBe(false);
    expect(boton(raiz, 'editar-cuenta')).toBeNull();
    expect(boton(raiz, 'abonar')).toBeNull();
  });

  it('con permisos crea cuenta y tarjeta, y edita la elegida', async () => {
    const { raiz, store, cambios } = await montar('expandido', 'escritorio', false, false, [
      P.cuentas.crear,
      P.cuentas.editar,
    ]);

    boton(raiz, 'agregar-tarjeta')!.click();
    expect(store.form()).toMatchObject({ kind: 'account', accountType: 'credit' });
    boton(raiz, 'agregar-cuenta')!.click();
    expect(store.form()).toMatchObject({ kind: 'account', accountType: undefined });
    cambios();
    boton(raiz, 'editar-cuenta')!.click();
    expect(store.form()).toMatchObject({ kind: 'account', account: { id: 'a' } });
  });
});
