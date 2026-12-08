import { type Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/session';
import type { Account, Movement } from '@core/state';
import { todayIso } from '@core/utils/dates';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { Dispositivo, Pantalla, TamanoDePantalla } from '@ui/pantalla';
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

async function montar(tamano: TamanoDePantalla, dispositivo: Dispositivo) {
  const montado = pruebaRender(AccountsTabComponent, {
    session: sesionDe().conCapacidad(P.cuentas.ver, P.movimientos.ver),
    data: datosDe({ accounts: CUENTAS, movements: MOVIMIENTOS(todayIso()) }),
    providers: [
      provideRouter([]) as unknown as Provider,
      { provide: Pantalla, useValue: { tamano: signal(tamano), dispositivo: signal(dispositivo) } },
    ],
  });
  montado.cambios();
  await montado.estable();
  montado.cambios();
  const raiz = montado.fixture.nativeElement as HTMLElement;
  return { ...montado, raiz, hay: (slot: string) => raiz.querySelector(`[data-slot="${slot}"]`) !== null };
}

describe('Cuentas por dispositivo', () => {
  it('móvil: tarjeta de saldo total y carruseles, sin tabla', async () => {
    const { raiz, hay } = await montar('compacto', 'movil');

    expect(hay('cuentas-movil')).toBe(true);
    expect(hay('saldo-total')).toBe(true);
    expect(hay('carrusel-de-tarjetas')).toBe(true);
    expect(hay('tarjeta-de-credito')).toBe(true);
    expect(raiz.querySelectorAll('fin-carrusel-paginas').length).toBeGreaterThanOrEqual(3);
    expect(raiz.querySelector('table')).toBeNull();
    expect(hay('cuentas-escritorio')).toBe(false);
  });

  it('móvil: los indicadores van apilados, de dos en dos y sin recortar el texto con puntos suspensivos', async () => {
    const { raiz } = await montar('compacto', 'movil');

    const paginas = raiz.querySelectorAll('[data-slot="indicadores"] [finPagina]');
    expect(paginas.length).toBe(3);
    paginas.forEach((pagina) => expect(pagina.className).toContain('[&_.truncate]:whitespace-normal'));
    const indicadores = raiz.querySelectorAll('[data-slot="indicadores"] fin-indicador');
    expect(indicadores.length).toBe(6);
    indicadores.forEach((indicador) => expect(indicador.getAttribute('data-disposicion')).toBe('apilada'));
  });

  it('tableta: los indicadores dejan que el texto largo salte de línea', async () => {
    const { raiz } = await montar('medio', 'tableta');

    expect(raiz.querySelector('[data-slot="indicadores"]')?.className).toContain('[&_.truncate]:whitespace-normal');
  });

  it('escritorio: los indicadores van apilados y no parten las cifras a mitad de palabra', async () => {
    const { raiz } = await montar('expandido', 'escritorio');
    const grupo = raiz.querySelector('[data-slot="indicadores"]');
    expect(grupo?.className).not.toContain('break-words');
    grupo
      ?.querySelectorAll('fin-indicador')
      .forEach((indicador) => expect(indicador.getAttribute('data-disposicion')).toBe('apilada'));
  });

  it('móvil: un solo carrusel con débito y crédito, sin lista de cuentas ni detalle en línea', async () => {
    const { raiz, hay } = await montar('compacto', 'movil');

    expect(hay('lista-de-cuentas')).toBe(false);
    expect(hay('fila-de-cuenta')).toBe(false);
    expect(raiz.querySelector('[data-slot="cuentas-movil"] fin-cuentas-detalle')).toBeNull();
    const tarjetas = [...raiz.querySelectorAll('[data-slot="carrusel-de-tarjetas"] [data-slot="tarjeta-de-credito"]')];
    expect(tarjetas.length).toBe(3);
    expect(tarjetas.map((tarjeta) => tarjeta.textContent?.includes('Débito'))).toEqual([true, true, false]);
    expect(tarjetas[2].textContent).toContain('Crédito');
    expect(raiz.querySelectorAll('[data-slot="carrusel-de-tarjetas"] [finPagina]').length).toBe(3);
  });

  it('móvil: tocar una tarjeta abre directo el extracto y detalle de esa cuenta', async () => {
    const { raiz, cambios, estable, store } = await montar('compacto', 'movil');

    (raiz.querySelector('[data-slot="tarjeta-seleccionar"]') as HTMLButtonElement).click();
    cambios();
    await estable();

    expect(store.inspector()).toMatchObject({ type: 'account', id: 'a' });
    expect(document.body.querySelector('fin-cuentas-detalle')).toBeNull();
  });

  it('móvil: los indicadores igualan altura y centran su contenido', async () => {
    const { raiz } = await montar('compacto', 'movil');

    const paginas = raiz.querySelectorAll('[data-slot="indicadores"] [finPagina]');
    paginas.forEach((pagina) => {
      expect(pagina.className).toContain('items-stretch');
      expect(pagina.className).not.toContain('items-start');
      expect(pagina.className).toContain('text-center');
      expect(pagina.className).toContain('[&_fin-indicador]:flex');
      expect(pagina.className).toContain('[&_fin-indicador]:items-center');
      expect(pagina.className).toContain('[&_fin-indicador]:justify-center');
      expect(pagina.className).toContain('[&_fin-indicador>div]:items-center');
    });
  });

  it('tableta: tarjetas en carrusel de dos por vista, cuentas a la izquierda y detalle a la derecha', async () => {
    const { raiz, hay } = await montar('medio', 'tableta');

    expect(hay('cuentas-tableta')).toBe(true);
    const carrusel = raiz.querySelector(
      '[data-slot="carrusel-de-tarjetas"] [data-slot="carrusel-pista"]',
    ) as HTMLElement;
    expect(carrusel.style.getPropertyValue('--fin-por-vista')).toBe('2');
    expect(hay('lista-de-cuentas')).toBe(true);
    expect(hay('detalle-de-cuenta')).toBe(true);
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('escritorio: columnas de cuentas y tarjetas, gráficas y tabla de movimientos', async () => {
    const { raiz, hay } = await montar('expandido', 'escritorio');

    expect(hay('cuentas-escritorio')).toBe(true);
    expect(hay('lista-de-cuentas')).toBe(true);
    expect(hay('lista-de-tarjetas')).toBe(true);
    expect(hay('grafica-de-saldos')).toBe(true);
    expect(hay('grafica-de-flujo')).toBe(true);
    expect(raiz.querySelector('[data-tour="cuentas-tabla"]')).not.toBeNull();
    expect(hay('carrusel-pista')).toBe(false);
  });

  it('escritorio: elegir una cuenta abre el detalle en el inspector', async () => {
    const { raiz, cambios, store } = await montar('expandido', 'escritorio');

    (raiz.querySelector('[data-slot="fila-de-cuenta"]') as HTMLButtonElement).click();
    cambios();

    expect(store.accountFilter()).toBe('a');
    expect(store.inspector()?.id).toBe('a');
  });

  it('ultra: cuentas, tarjetas, detalle y tabla a la vez con indicadores en el panel derecho', async () => {
    const { raiz, hay } = await montar('ultra', 'ultra');

    expect(hay('cuentas-ultra')).toBe(true);
    expect(hay('lista-de-cuentas')).toBe(true);
    expect(hay('lista-de-tarjetas')).toBe(true);
    expect(hay('detalle-de-cuenta')).toBe(true);
    expect(raiz.querySelector('[data-tour="cuentas-tabla"]')).not.toBeNull();
    expect(raiz.querySelector('fin-panel-derecho [data-tour="cuentas-kpis"]')).not.toBeNull();
  });

  it('la deuda en tarjetas usa el tono neutro y no el rojo decorativo', async () => {
    const { raiz } = await montar('compacto', 'movil');

    const etiquetas = [...raiz.querySelectorAll('fin-indicador')].filter((nodo) =>
      (nodo.textContent ?? '').includes('Deuda'),
    );
    expect(etiquetas.length).toBeGreaterThan(0);
    etiquetas.forEach((nodo) => expect(nodo.innerHTML).not.toContain('bg-danger-soft'));
  });
});
