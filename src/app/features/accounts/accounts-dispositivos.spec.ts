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
    expect(hay('carrusel-de-cuentas')).toBe(true);
    expect(hay('tarjeta-de-cuenta')).toBe(true);
    expect(raiz.querySelectorAll('fin-carrusel-paginas').length).toBeGreaterThanOrEqual(2);
    expect(raiz.querySelector('table')).toBeNull();
    expect(hay('cuentas-escritorio')).toBe(false);
  });

  it('móvil: los indicadores van en cuadrícula de dos y no repiten la cifra del héroe', async () => {
    const { raiz } = await montar('compacto', 'movil');

    const grupo = raiz.querySelector('[data-slot="indicadores"] > div') as HTMLElement;
    expect(grupo.className).toContain('grid-cols-2');
    const indicadores = raiz.querySelectorAll('[data-slot="indicadores"] fin-indicador');
    expect(indicadores.length).toBe(4);
    indicadores.forEach((indicador) => expect(indicador.getAttribute('data-disposicion')).toBe('apilada'));
    expect(raiz.querySelector('[data-slot="indicadores"]')?.textContent).not.toContain('Cuentas de efectivo');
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

  it('móvil: un solo carrusel con las cuentas y luego las tarjetas de crédito, sin lista vertical', async () => {
    const { raiz, hay } = await montar('compacto', 'movil');

    expect(hay('lista-de-cuentas')).toBe(false);
    expect(hay('fila-de-cuenta')).toBe(false);
    expect(hay('carrusel-de-tarjetas')).toBe(false);
    expect(raiz.querySelector('[data-slot="cuentas-movil"] fin-cuentas-detalle')).toBeNull();
    const tarjetas = [...raiz.querySelectorAll('[data-slot="carrusel-de-cuentas"] [data-slot="tarjeta-de-cuenta"]')];
    expect(tarjetas.map((tarjeta) => tarjeta.querySelector('b')?.textContent)).toEqual([
      'Ahorros Uno',
      'Efectivo',
      'Visa Oro',
    ]);
    const credito = tarjetas[2];
    expect(credito.textContent).toContain('Deuda actual');
    expect(credito.textContent).toContain('Crédito disponible');
    expect(credito.textContent).toContain('4242');
  });

  it('móvil: cada tarjeta es un botón con nombre accesible igual a su texto visible', async () => {
    const { raiz } = await montar('compacto', 'movil');

    const botones = [...raiz.querySelectorAll<HTMLButtonElement>('[data-slot="tarjeta-de-cuenta"] button')];
    expect(botones[0].hasAttribute('aria-label')).toBe(false);
    expect(botones[2].textContent).toMatch(/Visa Oro[\s\S]*disponible/i);
    const pista = raiz.querySelector('[data-slot="carrusel-pista"]')!;
    expect(pista.getAttribute('aria-roledescription')).toBe('carrusel');
  });

  it('móvil: debajo del carrusel van los últimos movimientos de la tarjeta seleccionada con Ver todos', async () => {
    const { raiz, cambios, estable } = await montar('compacto', 'movil');
    await estable();
    cambios();

    const seccion = raiz.querySelector('[data-slot="ultimos-movimientos"]');
    expect(seccion).not.toBeNull();
    expect(seccion!.querySelector('[data-slot="accion-de-seccion"]')?.getAttribute('href')).toContain('cuenta=a');
  });

  it('móvil: los indicadores muestran título y valor hasta en dos líneas', async () => {
    const { raiz } = await montar('compacto', 'movil');

    expect(raiz.querySelector('[data-slot="indicadores"] > div')?.className).toContain('[&_.truncate]:line-clamp-2');
  });

  it('móvil: el buscador solo aparece con muchas cuentas', async () => {
    const { raiz } = await montar('compacto', 'movil');

    expect(raiz.querySelector('[data-slot="abrir-filtros"]')).toBeNull();
  });

  it('móvil: tocar una tarjeta abre directo el extracto y detalle de esa tarjeta', async () => {
    const { raiz, cambios, estable, store } = await montar('compacto', 'movil');

    const tarjetas = raiz.querySelectorAll<HTMLButtonElement>('[data-slot="tarjeta-de-cuenta"] button');
    tarjetas[2].click();
    cambios();
    await estable();

    expect(store.inspector()).toMatchObject({ type: 'card', id: 'v' });
    expect(document.body.querySelector('fin-cuentas-detalle')).toBeNull();
  });

  it('tableta vertical: héroe, cuatro indicadores, tarjetas de dos por vista y lista a lo ancho con detalle en hoja', async () => {
    const { raiz, hay, cambios } = await montar('medio', 'tableta');

    expect(hay('cuentas-tableta')).toBe(true);
    expect(hay('saldo-total')).toBe(true);
    expect(raiz.querySelectorAll('[data-slot="indicadores"] fin-indicador')).toHaveLength(4);
    const carrusel = raiz.querySelector(
      '[data-slot="carrusel-de-tarjetas"] [data-slot="carrusel-pista"]',
    ) as HTMLElement;
    expect(carrusel.style.getPropertyValue('--fin-por-vista')).toBe('2');
    expect(hay('lista-de-cuentas')).toBe(true);
    expect(raiz.querySelector('[data-slot="cuentas-tableta"] fin-cuentas-detalle')).toBeNull();
    expect(raiz.querySelector('table')).toBeNull();
    (raiz.querySelector('[data-slot="fila-de-cuenta"]') as HTMLButtonElement).click();
    cambios();
    expect(document.body.querySelector('[data-slot="hoja-contenido"] fin-cuentas-detalle')).not.toBeNull();
  });

  it('tableta horizontal: tres tarjetas por vista y lista con detalle lado a lado', async () => {
    const { raiz, hay } = await montar('amplio', 'tableta');

    const carrusel = raiz.querySelector(
      '[data-slot="carrusel-de-tarjetas"] [data-slot="carrusel-pista"]',
    ) as HTMLElement;
    expect(carrusel.style.getPropertyValue('--fin-por-vista')).toBe('3');
    expect(hay('lista-de-cuentas')).toBe(true);
    expect(hay('detalle-de-cuenta')).toBe(true);
  });

  it('tableta: las acciones de crear van al menú de la cabecera y no en filas de botones', async () => {
    const { raiz } = await montar('medio', 'tableta');

    expect(raiz.querySelector('[data-tour="cuentas-nueva"]')).toBeNull();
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

  it('la deuda en tarjetas va en el héroe y no en un indicador rojo decorativo', async () => {
    const { raiz } = await montar('medio', 'tableta');

    expect(raiz.querySelector('[data-slot="saldo-total"]')?.textContent).toContain('Deuda en tarjetas');
    raiz
      .querySelectorAll('[data-slot="indicadores"] fin-indicador')
      .forEach((nodo) => expect(nodo.innerHTML).not.toContain('bg-danger-soft'));
  });
});
