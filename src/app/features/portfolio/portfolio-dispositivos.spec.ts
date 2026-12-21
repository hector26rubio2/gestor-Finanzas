import { getDebugNode, type Provider } from '@angular/core';
import { BrnTooltip } from '@spartan-ng/brain/tooltip';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import type { Investment } from '@core/state';
import { datosDe } from '@testing/datos-de-prueba';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import type { TamanoDePantalla } from '@ui/pantalla';
import { PortfolioFachada } from './portfolio.fachada';
import { PortfolioTabComponent } from './portfolio-tab';

const INVERSIONES: Investment[] = [
  {
    id: 'i1',
    name: 'CDT',
    type: 'CDT',
    value: 1_100_000,
    cost: 1_000_000,
    currency: 'COP',
    netContributions: 0,
    sinValoracion: false,
  },
  {
    id: 'i2',
    name: 'Acciones',
    type: 'Acciones',
    value: 400_000,
    cost: 500_000,
    currency: 'COP',
    netContributions: 0,
    sinValoracion: false,
  },
];

async function montar(tamano: TamanoDePantalla, apaisado = false) {
  const montado = pruebaRender(PortfolioTabComponent, {
    session: sesionDe().conCapacidad(P.patrimonio.ver),
    data: datosDe({ investments: INVERSIONES }),
    providers: [provideRouter([]) as unknown as Provider, pantallaDe(tamano, apaisado)],
  });
  for (let i = 0; i < 3; i++) {
    montado.cambios();
    await montado.estable();
  }
  const raiz = montado.fixture.nativeElement as HTMLElement;
  const fachada = montado.fixture.debugElement.injector.get(PortfolioFachada);
  return { ...montado, raiz, fachada, hay: (slot: string) => raiz.querySelector(`[data-slot="${slot}"]`) !== null };
}

describe('Patrimonio por dispositivo', () => {
  it('móvil: tarjeta de patrimonio neto, dona con porcentajes, lista y gráfica, sin tabla', async () => {
    const { raiz, hay } = await montar('compacto');

    expect(hay('patrimonio-movil')).toBe(true);
    expect(hay('patrimonio-neto')).toBe(true);
    expect(hay('porcentajes')).toBe(true);
    expect(raiz.querySelectorAll('[data-slot="fila-de-inversion"]').length).toBe(2);
    expect(raiz.querySelectorAll('fin-carrusel-paginas').length).toBe(0);
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('móvil: el rendimiento va en verde si gana y en rojo si pierde', async () => {
    const { raiz } = await montar('compacto');

    const filas = [...raiz.querySelectorAll('[data-slot="fila-de-inversion"]')];
    expect(filas[0].querySelector('small.text-success')).not.toBeNull();
    expect(filas[1].querySelector('small.text-destructive')).not.toBeNull();
  });

  it('móvil: tocar una inversión la elige y abre su ficha en el inspector, sin otra hoja encima', async () => {
    const { raiz, fachada, store, cambios, estable } = await montar('compacto');

    raiz.querySelector<HTMLButtonElement>('[data-slot="fila-de-inversion"]')?.click();
    cambios();
    await estable();
    cambios();

    expect(fachada.inversionElegida()?.id).toBe('i1');
    expect(store.inspector()).toEqual({ type: 'investment', id: 'i1' });
    expect(document.body.querySelector('[data-slot="detalle-de-inversion"]')).toBeNull();
    expect(document.body.querySelectorAll('hlm-sheet-content').length).toBe(0);
  });

  it('móvil: las tres cifras sueltas pasan a la tarjeta de patrimonio neto y se ocultan con el ojo', async () => {
    const { raiz, cambios, estable } = await montar('compacto');

    expect(raiz.querySelector('fin-cartera-indicadores')).toBeNull();
    const cifras = raiz.querySelector('[data-slot="cifras-del-patrimonio"]')!;
    expect(cifras.querySelectorAll('dt').length).toBe(3);
    expect(cifras.textContent).not.toContain('••••••');

    raiz.querySelector<HTMLButtonElement>('[data-slot="alternar-cifras"]')!.click();
    cambios();
    await estable();
    cambios();

    const ocultas = [...raiz.querySelectorAll('[data-slot="cifras-del-patrimonio"] dd')].map((dd) =>
      dd.textContent?.trim(),
    );
    expect(ocultas.every((texto) => texto?.includes('••••••'))).toBe(true);
  });

  it('móvil: en vez de la gráfica de barras muestra un bloque compacto por inversión', async () => {
    const { raiz } = await montar('compacto');

    expect(raiz.querySelectorAll('[data-slot="bloque-costo-valor"]').length).toBe(2);
    expect(raiz.querySelector('[data-slot="costo-valor"] canvas, [data-slot="costo-valor"] fin-chart')).toBeNull();
  });

  it('móvil: cada fila trae icono por instrumento, flecha de variación y nombre en una línea', async () => {
    const { raiz } = await montar('compacto');

    const filas = [...raiz.querySelectorAll('[data-slot="fila-de-inversion"]')];
    expect(filas.every((fila) => fila.querySelector('[data-slot="icono-de-instrumento"]') !== null)).toBe(true);
    expect(filas[0].querySelector('small.text-success fin-icon')).not.toBeNull();
    expect(filas[1].querySelector('small.text-destructive fin-icon')).not.toBeNull();
    const nombre = filas[0].querySelector('strong.truncate');
    expect(nombre?.textContent?.trim()).toBe('CDT');
    expect(nombre?.hasAttribute('title')).toBe(false);
    expect(getDebugNode(filas[0])?.injector.get(BrnTooltip, null)?.brnTooltip()).toBe('CDT');
  });

  it('tableta vertical: resumen, composición, tabla de activos y detalle en panel lateral al elegir', async () => {
    const { raiz, hay, cambios } = await montar('medio');

    expect(raiz.querySelector('[data-orientacion]')?.getAttribute('data-orientacion')).toBe('vertical');
    expect(hay('patrimonio-vertical')).toBe(true);
    expect(hay('patrimonio-horizontal')).toBe(false);
    expect(hay('cifras-del-patrimonio')).toBe(true);
    expect(hay('distribucion')).toBe(true);
    expect(hay('costo-valor')).toBe(true);
    expect(hay('tabla-de-activos')).toBe(true);
    expect(hay('detalle-de-inversion')).toBe(false);
    expect(raiz.querySelector('fin-hoja')).toBeNull();
    (raiz.querySelector('[data-slot="fila-de-inversion"]') as HTMLButtonElement).click();
    cambios();
    const panel = raiz.querySelector('[data-slot="panel-lateral"]')!;
    expect(panel.getAttribute('role')).toBe('region');
    expect(panel.querySelector('[data-slot="detalle-de-inversion"]')).not.toBeNull();
    (raiz.querySelector('[data-slot="cerrar-detalle"]') as HTMLButtonElement).click();
    cambios();
    expect(hay('panel-lateral')).toBe(false);
  });

  it('tableta horizontal: resumen y composición a la izquierda, tabla y detalle persistente a la derecha', async () => {
    const { raiz, hay, cambios } = await montar('amplio');

    cambios();
    expect(raiz.querySelector('[data-orientacion]')?.getAttribute('data-orientacion')).toBe('horizontal');
    expect(raiz.querySelector('[data-slot="columna-resumen"] [data-slot="distribucion"]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="columna-activos"] [data-slot="tabla-de-activos"]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="panel-de-detalle"]')?.getAttribute('role')).toBe('region');
    expect(hay('detalle-de-inversion')).toBe(true);
    expect(hay('detalle-vacio')).toBe(false);
    expect(hay('panel-lateral')).toBe(false);
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('escritorio: indicadores, dona, costo contra valor y tabla densa', async () => {
    const { raiz, hay, store, cambios } = await montar('expandido');

    expect(hay('patrimonio-escritorio')).toBe(true);
    expect(hay('patrimonio-terminal-compacta')).toBe(true);
    expect(hay('selector-grafica-de-cartera')).toBe(true);
    raiz.querySelector<HTMLButtonElement>('tbody td[data-key=name] > button')!.click();
    cambios();
    expect(store.inspector()).toEqual({ type: 'investment', id: 'i1' });
    expect(hay('detalle-de-inversion')).toBe(false);
    expect(hay('indicadores')).toBe(true);
    expect(hay('distribucion')).toBe(true);
    expect(hay('costo-valor')).toBe(true);
    expect(hay('tabla-de-inversiones')).toBe(true);
    expect(raiz.querySelector('table')).not.toBeNull();
  });

  it('ultrawide: panel terminal con indicadores, gráficas, tabla y detalle bajo demanda', async () => {
    const { hay, raiz, store, cambios } = await montar('ultra');

    expect(hay('patrimonio-ultra')).toBe(true);
    expect(hay('terminal')).toBe(true);
    expect(hay('distribucion')).toBe(true);
    expect(hay('tabla-de-inversiones')).toBe(true);
    expect(hay('panel-lateral')).toBe(false);
    expect(hay('columna-de-detalle')).toBe(false);
    expect(store.inspector()).toBeNull();
    raiz.querySelector<HTMLTableRowElement>('tbody tr')!.click();
    cambios();
    expect(store.inspector()).toEqual({ type: 'investment', id: 'i1' });
    expect(hay('panel-lateral')).toBe(false);
    expect(hay('flecha-de-inversion')).toBe(true);
    expect(hay('editar-inversion')).toBe(false);
    expect(raiz.querySelector('thead')?.textContent).not.toContain('Acciones');
    raiz.querySelectorAll<HTMLButtonElement>('tbody td[data-key=name] > button')[1].click();
    cambios();
    expect(store.inspector()).toMatchObject({ type: 'investment', id: 'i2' });
  });

  it('la distribución por tipo suma 100 % y ordena de mayor a menor', async () => {
    const { fachada } = await montar('expandido');

    const partes = fachada.distribucionPorTipo();
    expect(partes.map((parte) => parte.tipo)).toEqual(['CDT', 'Acciones']);
    expect(partes.reduce((suma, parte) => suma + parte.porcentaje, 0)).toBeCloseTo(100);
  });
});
