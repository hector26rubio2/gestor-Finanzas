import { type Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';
import { BrnTooltip } from '@spartan-ng/brain/tooltip';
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

async function montar(tamano: TamanoDePantalla, dispositivo: Dispositivo, apaisado = false, abonoAbierto = false) {
  const montado = pruebaRender(AccountsTabComponent, {
    session: sesionDe().conCapacidad(P.cuentas.ver, P.movimientos.ver),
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

describe('Cuentas por dispositivo', () => {
  it('móvil: tarjeta de saldo total, lista de cuentas y carrusel de gráficas, sin tabla', async () => {
    const { raiz, hay } = await montar('compacto', 'movil');

    expect(hay('cuentas-movil')).toBe(true);
    expect(hay('saldo-total')).toBe(true);
    expect(hay('carrusel-de-cuentas')).toBe(true);
    expect(hay('lista-de-cuentas')).toBe(true);
    expect(hay('tarjeta-de-cuenta')).toBe(false);
    expect(raiz.querySelectorAll('fin-carrusel-paginas')).toHaveLength(1);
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

  it('tableta vertical: seleccionar la primera cuenta al entrar no cierra un abono abierto por atajo', async () => {
    const { store } = await montar('medio', 'tableta', false, true);
    expect(store.accountFilter()).toBe('a');
    expect(store.inspector()).toEqual({ type: 'card', id: 'v' });
    expect(store.cardPaymentMode()).toBe(true);
  });

  it('tableta: los indicadores se montan dentro del carrusel compartido', async () => {
    const { raiz } = await montar('medio', 'tableta');

    expect(raiz.querySelector('fin-carrusel-paginas[data-slot="indicadores"] fin-indicador')).not.toBeNull();
  });

  it('escritorio: los indicadores van apilados y no parten las cifras a mitad de palabra', async () => {
    const { raiz } = await montar('expandido', 'escritorio');
    const grupo = raiz.querySelector('[data-slot="indicadores"]');
    expect(grupo?.className).not.toContain('break-words');
    grupo
      ?.querySelectorAll('fin-indicador')
      .forEach((indicador) => expect(indicador.getAttribute('data-disposicion')).toBe('apilada'));
  });

  it('móvil: una lista compacta con cuentas y luego tarjetas de crédito', async () => {
    const { raiz, hay } = await montar('compacto', 'movil');

    expect(hay('lista-de-cuentas')).toBe(true);
    expect(hay('fila-de-cuenta')).toBe(false);
    expect(hay('carrusel-de-tarjetas')).toBe(false);
    expect(raiz.querySelector('[data-slot="cuentas-movil"] fin-cuentas-detalle')).toBeNull();
    const tarjetas = [...raiz.querySelectorAll('[data-slot="lista-de-cuentas"] [data-slot="seleccionar-tarjeta"]')];
    expect(tarjetas.map((tarjeta) => tarjeta.querySelector('span > span')?.textContent)).toEqual([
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

    const botones = [
      ...raiz.querySelectorAll<HTMLButtonElement>('[data-slot="lista-de-cuentas"] [data-slot="seleccionar-tarjeta"]'),
    ];
    expect(botones[0].hasAttribute('aria-label')).toBe(false);
    expect(botones[2].textContent).toMatch(/Visa Oro[\s\S]*disponible/i);
    expect(raiz.querySelector('[data-slot=lista-de-cuentas] [aria-roledescription=carrusel]')).toBeNull();
  });

  it('móvil: debajo de la lista van los últimos movimientos de la tarjeta seleccionada con Ver todos', async () => {
    const { raiz, cambios, estable } = await montar('compacto', 'movil');
    await estable();
    cambios();

    const seccion = raiz.querySelector('[data-slot="ultimos-movimientos"]');
    expect(seccion).not.toBeNull();
    expect(seccion!.querySelector('[data-slot="accion-de-seccion"]')?.getAttribute('href')).toContain('cuenta=a');
  });

  it('móvil: los indicadores muestran título y valor completos', async () => {
    const { raiz } = await montar('compacto', 'movil');

    expect(raiz.querySelector('[data-slot="indicadores"] > div')?.className).toContain(
      '[&_.truncate]:line-clamp-none!',
    );
  });

  it('móvil: el buscador solo aparece con muchas cuentas', async () => {
    const { raiz } = await montar('compacto', 'movil');

    expect(raiz.querySelector('[data-slot="abrir-filtros"]')).toBeNull();
  });

  it('móvil: tocar una tarjeta abre directo el extracto y detalle de esa tarjeta', async () => {
    const { raiz, cambios, estable, store } = await montar('compacto', 'movil');

    const tarjetas = raiz.querySelectorAll<HTMLButtonElement>(
      '[data-slot="lista-de-cuentas"] [data-slot="seleccionar-tarjeta"]',
    );
    tarjetas[2].click();
    cambios();
    await estable();

    expect(store.inspector()).toMatchObject({ type: 'card', id: 'v' });
    expect(document.body.querySelector('fin-cuentas-detalle')).toBeNull();
  });

  it.each([
    ['medio', 'vertical'],
    ['amplio', 'horizontal'],
  ] as const)(
    'tableta %s: selecciona en el carrusel y abre el inspector sin perder el detalle',
    async (tamano, orientacion) => {
      const { raiz, hay, cambios, store } = await montar(tamano, 'tableta');

      expect(hay('cuentas-tableta')).toBe(true);
      expect(raiz.querySelector('[data-orientacion]')?.getAttribute('data-orientacion')).toBe(orientacion);
      expect(hay('saldo-total')).toBe(true);
      expect(hay(`cuentas-${orientacion}`)).toBe(true);
      expect(hay('carrusel-de-cuentas')).toBe(true);
      const tarjetas = [...raiz.querySelectorAll<HTMLButtonElement>('[data-slot="seleccionar-tarjeta"]')];
      expect(tarjetas).toHaveLength(3);
      const zona = raiz.querySelector('[data-slot="zona-detalle"]')!;
      expect(zona.getAttribute('role')).toBe('region');
      expect(zona.querySelector('[data-slot="titulo-de-movimientos"]')).not.toBeNull();

      tarjetas[2].click();
      cambios();
      expect(tarjetas[2].getAttribute('aria-pressed')).toBe('true');
      expect(zona.getAttribute('aria-label')).toBe('Visa Oro');
      expect(store.inspector()).toBeNull();
      const ojo = tarjetas[2]
        .closest('fin-cuenta-tarjeta')
        ?.querySelector<HTMLButtonElement>('[data-slot="ver-detalle-en-tarjeta"]');
      expect(ojo?.getAttribute('aria-label')).toContain('Visa Oro');
      expect(ojo?.querySelector('fin-icon')).not.toBeNull();
      ojo?.click();
      cambios();
      expect(store.inspector()).toMatchObject({ type: 'card', id: 'v' });
      expect(store.accountFilter()).toBe('v');
      expect(zona.getAttribute('aria-label')).toBe('Visa Oro');
    },
  );

  it('tableta: tooltip único conserva nombre al foco y moneda de cada cifra al pasar el puntero', async () => {
    const { fixture, raiz, cambios } = await montar('medio', 'tableta');
    const botones = fixture.debugElement.queryAll(By.css('[data-slot=seleccionar-tarjeta]'));
    const credito = botones.find((boton) => boton.nativeElement.textContent.includes('Visa Oro'))!;
    const tooltip = credito.injector.get(BrnTooltip);
    expect(tooltip.brnTooltip()).toBe('Visa Oro');
    const deuda = credito.nativeElement.querySelector('[data-slot=deuda-en-tarjeta]') as HTMLElement;
    const disponible = credito.nativeElement.querySelector('[data-slot=disponible-en-tarjeta]') as HTMLElement;
    const pasarPuntero = (elemento: HTMLElement, pointerType: string) => {
      const evento = new Event('pointerover', { bubbles: true });
      Object.defineProperty(evento, 'pointerType', { value: pointerType });
      elemento.dispatchEvent(evento);
      cambios();
    };
    pasarPuntero(deuda, 'mouse');
    expect(tooltip.brnTooltip()).toMatch(/COP\s+0/);
    pasarPuntero(disponible, 'pen');
    expect(tooltip.brnTooltip()).toMatch(/COP\s+1[.,]000[.,]000/);
    credito.nativeElement.dispatchEvent(new Event('focus'));
    cambios();
    expect(tooltip.brnTooltip()).toBe('Visa Oro');
    pasarPuntero(disponible, 'touch');
    expect(tooltip.brnTooltip()).toBe('Visa Oro');
    // El tooltip de detalle continúa siendo independiente y el contenido de crédito no se pierde.
    expect(raiz.querySelector('[data-slot=ver-detalle-en-tarjeta]')).not.toBeNull();
    expect(
      credito.query(By.css('[data-slot=deuda-en-tarjeta]')).injector.get(BrnTooltip, null, { self: true }),
    ).toBeNull();
  });

  it('tableta: las acciones de crear van al menú de la cabecera y no en filas de botones', async () => {
    const { raiz } = await montar('medio', 'tableta');

    expect(raiz.querySelector('[data-tour="cuentas-nueva"]')).toBeNull();
  });

  it('escritorio: carrusel con buscador, detalle persistente y gráficas generales separadas', async () => {
    const { raiz, hay, cambios } = await montar('expandido', 'escritorio');
    expect(hay('cuentas-escritorio')).toBe(true);
    expect(hay('lista-de-cuentas')).toBe(false);
    expect(hay('carrusel-pista')).toBe(true);
    expect(hay('zona-detalle')).toBe(true);
    expect(hay('grafica-de-saldos')).toBe(true);
    const cambiar = raiz.querySelectorAll<HTMLButtonElement>('[data-slot=graficas] [role=tab]')[1];
    cambiar.click();
    cambios();
    expect(hay('grafica-de-flujo')).toBe(true);

    const navegacion = raiz.querySelector('[data-slot=cuentas-navegacion]');
    expect(navegacion?.querySelector('fin-select-or-create')).not.toBeNull();
    expect(navegacion?.querySelector('[data-slot=graficas]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot=zona-detalle] [data-slot=graficas]')).toBeNull();
  });

  it('escritorio: elegir tarjeta actualiza el detalle y conserva la opción de abrir el inspector', async () => {
    const { raiz, cambios, store } = await montar('expandido', 'escritorio');
    const tarjetas = raiz.querySelectorAll<HTMLButtonElement>('[data-slot=seleccionar-tarjeta]');
    tarjetas[2].click();
    cambios();
    expect(store.accountFilter()).toBe('v');
    expect(tarjetas[2].getAttribute('aria-pressed')).toBe('true');
    expect(store.inspector()).toBeNull();
    expect(raiz.querySelector('[data-slot=zona-detalle] [data-slot=grafica-de-saldo]')).not.toBeNull();
    raiz.querySelectorAll<HTMLButtonElement>('[data-slot=ver-detalle-en-tarjeta]')[2].click();
    cambios();
    expect(store.inspector()).toMatchObject({ type: 'card', id: 'v' });
  });

  it('ultra: cuentas, detalle y gráficas a la vez con indicadores en el panel derecho', async () => {
    const { raiz, hay, cambios, store, estable } = await montar('ultra', 'ultra');

    expect(hay('cuentas-ultra')).toBe(true);
    expect(hay('lista-de-cuentas')).toBe(false);
    const centro = raiz.querySelector('[data-slot="columna-detalle"]')!;
    expect(centro.querySelector('[role="search"] fin-select-or-create')).not.toBeNull();
    expect(centro.querySelector('[role="search"] hlm-combobox-input input[role="combobox"]')).not.toBeNull();
    expect(centro.querySelector('[role="search"] fin-select hlm-select-trigger')).not.toBeNull();
    const tarjetas = centro.querySelectorAll<HTMLButtonElement>(
      '[data-slot="carrusel-pista"] [data-slot="seleccionar-tarjeta"]',
    );
    expect(tarjetas).toHaveLength(3);
    tarjetas[2].click();
    cambios();
    expect(store.accountFilter()).toBe('v');
    expect(tarjetas[2].getAttribute('aria-pressed')).toBe('true');
    expect(store.inspector()).toBeNull();
    expect(centro.querySelector('[data-slot="grafica-de-saldo"]')).not.toBeNull();
    expect(centro.querySelector('[data-slot="titulo-de-movimientos"]')).not.toBeNull();
    expect(centro.querySelector('[data-slot="saldo-grande"]')).toBeNull();
    expect(centro.querySelector('[data-slot="acciones-de-cuenta"]')).toBeNull();
    expect(tarjetas[2].textContent).toMatch(/Visa[\s\S]*disponible/i);
    expect(centro.querySelector('[data-slot="silueta-grafica"]')).not.toBeNull();
    expect(centro.querySelector('[data-slot=silueta-grafica]')?.textContent).toContain('Cargando movimientos');
    await estable();
    cambios();
    expect(centro.querySelector('[data-slot="silueta-grafica"]')).toBeNull();
    expect(centro.querySelector('[data-slot=grafica-de-saldo] [role=status]')?.textContent).toContain(
      'No se pudo revisar todo el historial de la cuenta.',
    );
    expect(centro.querySelector('[data-slot=grafica-de-saldo] button')?.textContent).toContain('Reintentar');
    expect(centro.querySelector('fin-carrusel-paginas')).not.toBeNull();
    expect(centro.querySelector('[data-slot="carrusel-anterior"], [data-slot="carrusel-siguiente"]')).toBeNull();
    const botones = centro.querySelectorAll<HTMLButtonElement>('[data-slot="ver-detalle-en-tarjeta"]');
    botones[2].click();
    cambios();
    expect(store.inspector()).toMatchObject({ type: 'card', id: 'v' });
    expect(hay('zona-detalle')).toBe(true);
    const resumen = raiz.querySelector('[data-slot="resumen-de-cuentas"]');
    expect(resumen?.querySelector('[data-slot="saldo-total"]')).not.toBeNull();
    expect(resumen?.querySelector('[data-slot="grafica-de-saldos"]')).not.toBeNull();
    expect(resumen?.querySelector('[data-slot="grafica-de-flujo"]')).not.toBeNull();
    const detalle = raiz.querySelector('[data-slot="zona-detalle"]');
    expect(detalle?.querySelector('app-cuentas-detalle')).not.toBeNull();
    expect(detalle?.querySelector('[data-slot="grafica-de-flujo"]')).toBeNull();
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
