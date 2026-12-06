import { type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/session';
import type { Investment } from '@core/state';
import { datosDe } from '@testing/datos-de-prueba';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import type { TamanoDePantalla } from '@ui/pantalla';
import { PortfolioFachada } from './portfolio-fachada';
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

async function montar(tamano: TamanoDePantalla) {
  const montado = pruebaRender(PortfolioTabComponent, {
    session: sesionDe().conCapacidad(P.patrimonio.ver),
    data: datosDe({ investments: INVERSIONES }),
    providers: [provideRouter([]) as unknown as Provider, pantallaDe(tamano)],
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
  it('móvil: tarjeta de patrimonio neto, dona con porcentajes, lista y carrusel, sin tabla', async () => {
    const { raiz, hay } = await montar('compacto');

    expect(hay('patrimonio-movil')).toBe(true);
    expect(hay('patrimonio-neto')).toBe(true);
    expect(hay('porcentajes')).toBe(true);
    expect(raiz.querySelectorAll('[data-slot="fila-de-inversion"]').length).toBe(2);
    expect(raiz.querySelectorAll('fin-carrusel-paginas').length).toBe(1);
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('móvil: el rendimiento va en verde si gana y en rojo si pierde', async () => {
    const { raiz } = await montar('compacto');

    const filas = [...raiz.querySelectorAll('[data-slot="fila-de-inversion"]')];
    expect(filas[0].querySelector('small.text-success')).not.toBeNull();
    expect(filas[1].querySelector('small.text-destructive')).not.toBeNull();
  });

  it('móvil: tocar una inversión la elige y abre su detalle en una hoja', async () => {
    const { raiz, fachada, cambios, estable } = await montar('compacto');

    raiz.querySelector<HTMLButtonElement>('[data-slot="fila-de-inversion"]')?.click();
    cambios();
    await estable();
    cambios();

    expect(fachada.inversionElegida()?.id).toBe('i1');
    expect(document.body.querySelector('[data-slot="detalle-de-inversion"]')).not.toBeNull();
  });

  it('tableta: lista y detalle en dos paneles, sin tabla', async () => {
    const { raiz, hay } = await montar('medio');

    expect(hay('patrimonio-tableta')).toBe(true);
    expect(hay('lista-de-inversiones')).toBe(true);
    expect(hay('panel-de-detalle')).toBe(true);
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('escritorio: indicadores, dona, costo contra valor y tabla densa', async () => {
    const { raiz, hay } = await montar('expandido');

    expect(hay('patrimonio-escritorio')).toBe(true);
    expect(hay('indicadores')).toBe(true);
    expect(hay('distribucion')).toBe(true);
    expect(hay('costo-valor')).toBe(true);
    expect(hay('tabla-de-inversiones')).toBe(true);
    expect(raiz.querySelector('table')).not.toBeNull();
  });

  it('ultrawide: panel terminal con indicadores, gráficas, tabla y detalle a la vez', async () => {
    const { hay } = await montar('ultra');

    expect(hay('patrimonio-ultra')).toBe(true);
    expect(hay('terminal')).toBe(true);
    expect(hay('distribucion')).toBe(true);
    expect(hay('tabla-de-inversiones')).toBe(true);
    expect(hay('panel-lateral')).toBe(true);
  });

  it('la distribución por tipo suma 100 % y ordena de mayor a menor', async () => {
    const { fachada } = await montar('expandido');

    const partes = fachada.distribucionPorTipo();
    expect(partes.map((parte) => parte.tipo)).toEqual(['CDT', 'Acciones']);
    expect(partes.reduce((suma, parte) => suma + parte.porcentaje, 0)).toBeCloseTo(100);
  });
});
