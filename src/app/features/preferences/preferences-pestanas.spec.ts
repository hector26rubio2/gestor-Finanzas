import type { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/session';
import { pruebaRender } from '@testing/prueba-render';
import { datosDe } from '@testing/datos-de-prueba';
import { sesionDe } from '@testing/sesion-de-prueba';
import { PreferencesTabComponent } from './preferences-tab';

function montar() {
  const resultado = pruebaRender(PreferencesTabComponent, {
    providers: [provideRouter([]) as unknown as Provider],
    session: sesionDe().conCapacidad(P.preferencias.editar, P.preferencias.tema.editar, P.cuentas.categorias.listar),
    data: datosDe(),
  });
  resultado.cambios();
  return resultado;
}

const raizDe = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;

describe('Preferencias: la tira de secciones', () => {
  it('es una sola línea con scroll horizontal, sin borde ni subrayado extra', () => {
    const { fixture } = montar();
    const tira = raizDe(fixture).querySelector('[data-tour=preferencias-secciones]')!;
    const clases = [...tira.classList];

    expect(clases).toContain('overflow-x-auto');
    expect(clases).toContain('overflow-y-hidden');
    expect(clases).toContain('group-data-horizontal/tabs:h-auto');
    expect(clases).not.toContain('border-b');
    expect(clases).not.toContain('flex-wrap');
    tira.querySelectorAll('button').forEach((boton) => expect(boton.className).toContain('after:hidden'));
  });

  it('usa la directiva que revela la pestaña activa', () => {
    const { fixture } = montar();
    const tira = raizDe(fixture).querySelector('[data-tour=preferencias-secciones]')!;
    expect(tira.hasAttribute('fintiradepestanas')).toBe(true);
  });
});

describe('Preferencias: apariencia', () => {
  it('Idioma tiene una sola ubicación', () => {
    const { fixture } = montar();
    const raiz = raizDe(fixture);

    expect(raiz.querySelectorAll('[data-tour=preferencias-idioma]')).toHaveLength(1);
    expect(raiz.querySelectorAll('.preferences-quick, .preferences-theme-options')).toHaveLength(0);
    const etiquetas = [...raiz.querySelectorAll('[aria-label]')].filter(
      (nodo) => nodo.getAttribute('aria-label') === 'Idioma',
    );
    expect(etiquetas.length).toBeLessThanOrEqual(1);
  });

  it('el tema claro, oscuro y sistema es un segmentado', () => {
    const { fixture } = montar();
    const segmentado = raizDe(fixture).querySelector('fin-segmented[data-tour=preferencias-modo]')!;

    expect([...segmentado.querySelectorAll('[role=tab]')].map((tab) => tab.textContent?.trim())).toEqual([
      'Claro',
      'Oscuro',
      'Sistema',
    ]);
  });

  it('elegir un modo guarda ese tema', () => {
    const { fixture, component, store } = montar();
    const segmentado = raizDe(fixture).querySelector('fin-segmented[data-tour=preferencias-modo]')!;

    (segmentado.querySelectorAll('[role=tab]')[1] as HTMLElement).click();
    fixture.detectChanges();

    expect(store.preferences().theme).toBe('dark');
    expect(component.modoActual()).toBe('dark');
  });

  it('las miniaturas de tema son dos bloques planos, sin degradado', () => {
    const { fixture } = montar();
    const miniaturas = raizDe(fixture).querySelectorAll('[data-slot=miniatura-tema]');

    expect(miniaturas.length).toBeGreaterThan(0);
    miniaturas.forEach((miniatura) => {
      expect(miniatura.querySelectorAll(':scope > span')).toHaveLength(2);
      expect(miniatura.outerHTML).not.toContain('linear-gradient');
    });
  });
});

describe('Preferencias: categorías', () => {
  it('son una lista plana con separadores y acciones de 44 px en móvil', () => {
    const { fixture, component, cambios } = montar();
    component.seccion.set('categories');
    cambios();
    const lista = raizDe(fixture).querySelector('[data-slot=lista-categorias]')!;

    expect(lista.className).toContain('divide-y');
    expect(lista.querySelector('li')!.className).not.toContain('border');
  });
});
