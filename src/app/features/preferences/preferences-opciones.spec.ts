import type { Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AppStore, CAPABILITIES, CatalogCommands } from '@core/state';
import { PreferencesFachada } from './preferences.fachada';

type Pedido = { language: string; theme: string; font: string; density: string; customThemeJson?: string | null };

function montar(actualizar = vi.fn((pedido: Pedido) => of(pedido)), extras: Provider[] = []) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      { provide: FinanceApiClient, useValue: { updatePreferences: actualizar } },
      ...extras,
    ],
  });
  const componente = TestBed.runInInjectionContext(() => new PreferencesFachada());
  return { componente, actualizar, store: TestBed.inject(AppStore) };
}

const ultimo = (actualizar: ReturnType<typeof vi.fn>) => actualizar.mock.calls.at(-1)![0] as Pedido;

describe('Preferencias: cada opción cambia la app y se guarda', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-density');
    document.documentElement.style.removeProperty('--font');
  });
  afterEach(() => vi.restoreAllMocks());

  it('la densidad cambia en pantalla, en las preferencias y se envía a la API', () => {
    const { componente, actualizar, store } = montar();

    componente.setDensity('compact');

    expect(document.documentElement.dataset['density']).toBe('compact');
    expect(store.preferences().density).toBe('compact');
    expect(ultimo(actualizar).density).toBe('compact');
  });

  it('la fuente cambia en pantalla, en las preferencias y se envía a la API', () => {
    const { componente, actualizar, store } = montar();

    componente.setFont('Georgia, serif');

    expect(document.documentElement.style.getPropertyValue('--font')).toBe('Georgia, serif');
    expect(store.preferences().font).toBe('Georgia, serif');
    expect(componente.valorDeFuente()).toBe('Georgia, serif');
    expect(componente.nombreDeFuente()).toBe('Georgia');
    expect(componente.fontOptions()).toContainEqual({ value: 'Georgia, serif', label: 'Georgia' });
    expect(ultimo(actualizar).font).toBe('Georgia, serif');
  });

  it('el idioma cambia en las preferencias y se envía a la API', async () => {
    const { componente, actualizar, store } = montar();

    await componente.setLocale('en');

    expect(store.preferences().locale).toBe('en');
    expect(ultimo(actualizar).language).toBe('en');
  });

  it('el tema se envía junto con el resto de las opciones ya elegidas', () => {
    const { componente, actualizar } = montar();
    componente.setDensity('compact');
    componente.setFont('Georgia, serif');

    componente.setTheme('light' as never);

    expect(ultimo(actualizar)).toMatchObject({ theme: 'light', density: 'compact', font: 'Georgia, serif' });
  });

  it('si no se puede guardar avisa en lugar de callar', async () => {
    const { componente, store } = montar(vi.fn(() => throwError(() => new Error('Sin conexión'))));

    componente.setDensity('compact');
    await Promise.resolve();
    await Promise.resolve();

    expect(store.toast.texto()).toBe('Sin conexión');
  });
});

describe('Preferencias: borrar el tema propio', () => {
  afterEach(() => vi.restoreAllMocks());

  const TEMA = {
    name: 'Mi tema',
    primary: '#15803d',
    secondary: '#ecf5ee',
    text: '#14261a',
    surface: '#ffffff',
    border: '#d6e5da',
    background: '#f4f8f5',
    radius: 12,
  };

  it('borrarMiTema quita el tema propio, avisa con su nombre y lo envía sin él', () => {
    const { componente, actualizar, store } = montar();
    store.preferences.update((p) => ({ ...p, customSaved: TEMA }));

    componente.borrarMiTema();

    expect(store.preferences().customSaved).toBeUndefined();
    expect(store.toast.texto()).toContain('Mi tema');
    const enviado = JSON.parse((actualizar.mock.calls.at(-1)![0] as Pedido).customThemeJson ?? 'null');
    expect(enviado === null || !('saved' in enviado)).toBe(true);
  });
});

describe('Preferencias: desactivar una categoría', () => {
  afterEach(() => vi.restoreAllMocks());

  const categoria = (cambios: Record<string, unknown> = {}) =>
    ({
      id: 'c1',
      name: 'Mercado',
      type: 2,
      color: '#123456',
      icon: 'tag',
      parent: null,
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      ...cambios,
    }) as never;

  const movements = vi.fn();
  const fila = (id: string) => ({
    id,
    date: '2026-10-01',
    kind: 2,
    effect: 2,
    flow: 2,
    status: 2,
    description: id,
    amount: { base: '10', original: { amount: '10', currency: 'COP' }, rate: '1' },
    links: { account: 'a', category: 'c1' },
    linkNames: {},
  });
  const pagina = (ids: string[], hasNext = false) => ({
    items: ids.map(fila),
    total: null,
    hasNext,
    nextCursor: hasNext ? 'siguiente' : null,
  });

  async function asentar() {
    TestBed.tick();
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  function montarConCategoria() {
    movements.mockReset().mockReturnValue(of(pagina([])));
    const montado = montar(undefined, [
      { provide: FinanceApiClient, useValue: { movements } },
      { provide: CAPABILITIES, useValue: { allows: () => true } },
    ]);
    const desactivar = vi.spyOn(TestBed.inject(CatalogCommands), 'desactivarCategoria').mockResolvedValue(undefined);
    montado.store.categories.set([categoria()]);
    montado.store.remoteState.set('ready');
    montado.store.organization.set({ id: 'org-1' } as never);
    return { ...montado, desactivar };
  }

  it('el aviso cuenta todas las páginas del servidor y no lo que hay en pantalla', async () => {
    const { componente, store } = montarConCategoria();
    movements.mockReturnValueOnce(of(pagina(['1', '2'], true))).mockReturnValueOnce(of(pagina(['3'])));
    store.data.update((datos) => ({ ...datos, movements: [] }));

    componente.porDesactivar.set(categoria());
    await asentar();

    expect(componente.textoDeDesactivar()).toContain('3 movimientos la usan');
    expect(movements.mock.calls[0][0]).toMatchObject({ filter: { categories: ['c1'] } });
  });

  it('sin movimientos el aviso no menciona usos', async () => {
    const { componente } = montarConCategoria();
    componente.porDesactivar.set(categoria());
    await asentar();

    expect(componente.textoDeDesactivar()).not.toMatch(/\d/);
  });

  it.each([
    ['falla', () => throwError(() => new Error('caída'))],
    ['queda incompleta', () => of(pagina([], true))],
  ])('si la lectura %s no da ninguna cifra', async (_caso, respuesta) => {
    const { componente } = montarConCategoria();
    movements.mockImplementation(respuesta);

    componente.porDesactivar.set(categoria());
    await asentar();

    expect(componente.textoDeDesactivar()).toContain('No se pudo contar');
    expect(componente.textoDeDesactivar()).not.toMatch(/\d/);
  });

  it('cambiar de categoría u organización no arrastra la cifra anterior', async () => {
    const { componente, store } = montarConCategoria();
    movements.mockReturnValueOnce(of(pagina(['1', '2']))).mockReturnValue(new Subject());
    componente.porDesactivar.set(categoria());
    await asentar();
    expect(componente.textoDeDesactivar()).toContain('2');

    componente.porDesactivar.set(categoria({ id: 'c2', name: 'Ocio' }));
    expect(componente.textoDeDesactivar()).toContain('Comprobando');
    expect(componente.textoDeDesactivar()).not.toMatch(/\d/);

    componente.porDesactivar.set(categoria());
    store.organization.set({ id: 'org-2' } as never);
    expect(componente.textoDeDesactivar()).not.toMatch(/\d/);
  });

  it('confirmar desactiva la categoría elegida y cierra la confirmación', async () => {
    const { componente, desactivar } = montarConCategoria();
    componente.porDesactivar.set(categoria());

    await componente.desactivarCategoria();

    expect(desactivar).toHaveBeenCalledWith('c1');
    expect(componente.porDesactivar()).toBeNull();
  });

  it('descartar no desactiva nada', async () => {
    const { componente, desactivar } = montarConCategoria();
    componente.porDesactivar.set(categoria());

    componente.porDesactivar.set(null);
    await componente.desactivarCategoria();

    expect(desactivar).not.toHaveBeenCalled();
  });

  it('si falla avisa con el motivo en lugar de callar', async () => {
    const { componente, store, desactivar } = montarConCategoria();
    desactivar.mockRejectedValueOnce(new Error('Tu acceso no permite esta operación.'));
    componente.porDesactivar.set(categoria());

    await componente.desactivarCategoria();

    expect(store.toast.texto()).toBe('Tu acceso no permite esta operación.');
  });
});
