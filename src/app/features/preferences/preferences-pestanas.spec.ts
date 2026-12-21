import type { Provider } from '@angular/core';
import { DeferBlockState } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import { type ApiCategory, BudgetsApi } from '@core/api';
import { of } from 'rxjs';
import { BudgetsStore } from '@features/budgets/budgets.store';
import { pruebaRender } from '@testing/prueba-render';
import { datosDe } from '@testing/datos-de-prueba';
import { sesionDe } from '@testing/sesion-de-prueba';
import { PreferencesTabComponent } from './preferences-tab';
import { PreferencesFachada } from './preferences.fachada';
import { pantallaDe } from '@testing/pantalla-de-prueba';

async function montar() {
  const resultado = pruebaRender(PreferencesTabComponent, {
    providers: [
      provideRouter([]) as unknown as Provider,
      pantallaDe('expandido'),
      { provide: BudgetsApi, useValue: { budgets: () => of([]) } },
    ],
    session: sesionDe().conCapacidad(P.preferencias.editar, P.preferencias.tema.editar, P.cuentas.categorias.listar),
    data: datosDe(),
  });
  resultado.cambios();
  for (const bloque of await resultado.fixture.getDeferBlocks()) await bloque.render(DeferBlockState.Complete);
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
describe('Preferencias: apariencia', () => {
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

describe('Preferencias: categorías', () => {
  it('pagina ingresos y gastos por separado y conserva la vista de solo lectura', async () => {
    const { fixture, component, store, cambios, estable } = await montar();
    const categorias: ApiCategory[] = ([1, 2] as const).flatMap((type) =>
      Array.from({ length: 7 }, (_, index) => ({
        id: `${type}-${index}`,
        name: `${type === 1 ? 'Ingreso' : 'Gasto'} ${index + 1}`,
        type,
        color: '#345678',
        icon: 'tag',
        parent: null,
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
      })),
    );
    store.categories.set(categorias);
    component.seccion.set('categories');
    cambios();
    await estable();
    fixture.debugElement.injector.get(BudgetsStore).estado.set('listo');
    cambios();
    const tablas = Array.from(raizDe(fixture).querySelectorAll('fin-tabla-paginada-de-categorias'));
    const tabla = (titulo: string) =>
      tablas.find((elemento) => elemento.querySelector('caption')?.textContent?.trim() === titulo)!;
    const ingresos = tabla('Ingresos');
    const gastos = tabla('Gastos');
    expect(ingresos.querySelectorAll('tbody tr')).toHaveLength(6);
    expect(gastos.querySelectorAll('tbody tr')).toHaveLength(6);
    expect(raizDe(fixture).querySelector('[aria-label^="Editar la categoría"]')).toBeNull();
    (gastos.querySelector('[aria-label="Página siguiente"]') as HTMLButtonElement).click();
    cambios();
    expect(gastos.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(gastos.querySelector('tbody')?.textContent).toContain('Gasto 7');
    expect(ingresos.querySelectorAll('tbody tr')).toHaveLength(6);
    expect(ingresos.querySelector('tbody')?.textContent).toContain('Ingreso 1');

    store.categories.set(categorias.filter(({ name }) => name !== 'Gasto 7'));
    cambios();
    expect(gastos.querySelectorAll('tbody tr')).toHaveLength(6);
    expect(gastos.querySelector('tbody')?.textContent).toContain('Gasto 1');
  });
});
