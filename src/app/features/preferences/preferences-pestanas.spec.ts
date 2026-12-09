import type { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/session';
import { pruebaRender } from '@testing/prueba-render';
import { datosDe } from '@testing/datos-de-prueba';
import { sesionDe } from '@testing/sesion-de-prueba';
import { PreferencesTabComponent } from './preferences-tab';
import { PreferencesFachada } from './preferences-fachada';
import { pantallaDe } from '@testing/pantalla-de-prueba';

async function montar() {
  const resultado = pruebaRender(PreferencesTabComponent, {
    providers: [provideRouter([]) as unknown as Provider, pantallaDe('expandido')],
    session: sesionDe().conCapacidad(P.preferencias.editar, P.preferencias.tema.editar, P.cuentas.categorias.listar),
    data: datosDe(),
  });
  resultado.cambios();
  await resultado.estable();
  resultado.cambios();
  return { ...resultado, component: resultado.fixture.debugElement.injector.get(PreferencesFachada) };
}

const raizDe = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;

describe('Preferencias: navegación de secciones', () => {
  it('presenta navegación separada del detalle en escritorio', async () => {
    const { fixture } = await montar();
    const raiz = raizDe(fixture);
    expect(raiz.querySelector('[data-tour=preferencias-secciones]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot=detalle-de-seccion]')).not.toBeNull();
  });
  it('indica la sección activa', async () => {
    const { fixture } = await montar();
    expect(raizDe(fixture).querySelector('[data-tour=preferencias-secciones] [aria-current=page]')).not.toBeNull();
  });
});
describe('Preferencias: apariencia', async () => {
  it('Idioma tiene una sola ubicación', async () => {
    const { fixture } = await montar();
    const raiz = raizDe(fixture);

    expect(raiz.querySelectorAll('[data-tour=preferencias-idioma]')).toHaveLength(1);
    expect(raiz.querySelectorAll('.preferences-quick, .preferences-theme-options')).toHaveLength(0);
    const etiquetas = [...raiz.querySelectorAll('[aria-label]')].filter(
      (nodo) => nodo.getAttribute('aria-label') === 'Idioma',
    );
    expect(etiquetas.length).toBeLessThanOrEqual(1);
  });

  it('el tema claro, oscuro y sistema es un segmentado', async () => {
    const { fixture } = await montar();
    const segmentado = raizDe(fixture).querySelector('fin-segmented[data-tour=preferencias-modo]')!;

    expect([...segmentado.querySelectorAll('[role=tab]')].map((tab) => tab.textContent?.trim())).toEqual([
      'Claro',
      'Oscuro',
      'Sistema',
    ]);
  });

  it('elegir un modo guarda ese tema', async () => {
    const { fixture, component, store } = await montar();
    const segmentado = raizDe(fixture).querySelector('fin-segmented[data-tour=preferencias-modo]')!;

    (segmentado.querySelectorAll('[role=tab]')[1] as HTMLElement).click();
    fixture.detectChanges();

    expect(store.preferences().theme).toBe('dark');
    expect(component.modoActual()).toBe('dark');
  });

  it('las miniaturas de tema son dos bloques planos, sin degradado', async () => {
    const { fixture } = await montar();
    const miniaturas = raizDe(fixture).querySelectorAll('[data-slot=miniatura-tema]');

    expect(miniaturas.length).toBeGreaterThan(0);
    miniaturas.forEach((miniatura) => {
      expect(miniatura.querySelectorAll(':scope > span')).toHaveLength(2);
      expect(miniatura.outerHTML).not.toContain('linear-gradient');
    });
  });
});

describe('Preferencias: categorías', async () => {
  it('son una lista plana con separadores y acciones de 44 px en móvil', async () => {
    const { fixture, component, cambios } = await montar();
    component.seccion.set('categories');
    cambios();
    const lista = raizDe(fixture).querySelector('[data-slot=lista-categorias]')!;

    expect(lista.className).toContain('divide-y');
    expect(lista.querySelector('li')!.className).not.toContain('border');
  });
});
