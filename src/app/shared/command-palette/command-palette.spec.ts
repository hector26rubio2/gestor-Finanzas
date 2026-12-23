import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { P } from '@core/modelo';
import { LedgerApi, type ApiMovement, type ApiMovementPage } from '@core/api';
import { CashFlow, EconomicEffect, MovementKind } from '@core/utils/movement-kinds';
import { of, Subject, throwError } from 'rxjs';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AppStore, navigation } from '@core/state';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { TutorialService } from '@shared/tutorial';
import { Dispositivo, Pantalla } from '@ui/pantalla';
import { CommandPaletteComponent } from './command-palette';
import { CommandPaletteService } from './command-palette.service';

function dispositivoFalso(dispositivo: Dispositivo) {
  return {
    provide: Pantalla,
    useValue: { tamano: signal(dispositivo === 'movil' ? 'compacto' : 'expandido'), dispositivo: signal(dispositivo) },
  };
}

describe('paleta de comandos', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        dispositivoFalso('escritorio'),
        provideRouter([
          { path: 'dashboard', children: [] },
          { path: 'movements', children: [] },
        ]),
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
        new TransportFalso().proveedor(),
      ],
    });
    const store = TestBed.inject(AppStore);
    store.featureFlags.set(Object.fromEntries(navigation.map((entrada) => [entrada.path, true])));
    store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [P.dashboard.ver, P.movimientos.ver] });
  });

  afterEach(() => vi.restoreAllMocks());

  it('Enter elige el comando filtrado sin emitir sobre elementos destruidos', async () => {
    const advertencias = vi.spyOn(console, 'warn');
    const fixture = TestBed.createComponent(CommandPaletteComponent);
    const servicio = TestBed.inject(CommandPaletteService);
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate');
    servicio.abrir();
    fixture.detectChanges();
    await fixture.whenStable();

    const entrada = document.querySelector<HTMLInputElement>('input[role=combobox]');
    expect(entrada).not.toBeNull();
    entrada!.value = 'movim';
    entrada!.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    entrada!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(navegar).toHaveBeenCalledTimes(1);
    expect(servicio.abierto()).toBe(false);
    const mensajes = advertencias.mock.calls.map((llamada) => String(llamada[0]));
    expect(mensajes.some((mensaje) => mensaje.includes('NG0953'))).toBe(false);
  });

  it('sin resultados el aviso queda fuera de la lista, como estado, y el campo no apunta a un elemento inexistente', async () => {
    const fixture = TestBed.createComponent(CommandPaletteComponent);
    TestBed.inject(CommandPaletteService).abrir();
    fixture.detectChanges();
    await fixture.whenStable();

    const entrada = document.querySelector<HTMLInputElement>('input[role=combobox]')!;
    entrada.value = 'zzzz-no-existe';
    entrada.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const lista = document.querySelector('[role=listbox]')!;
    const hijosAjenos = [...lista.children].filter(
      (hijo) => !['option', 'group', 'presentation'].includes(hijo.getAttribute('role') ?? ''),
    );
    expect(hijosAjenos).toEqual([]);
    const aviso = document.querySelector('[role=status][data-testid=paleta-sin-resultados]');
    expect(aviso?.textContent?.trim()).toBeTruthy();
    expect(lista.contains(aviso)).toBe(false);
    for (const atributo of ['aria-controls', 'aria-activedescendant']) {
      const id = entrada.getAttribute(atributo);
      if (id) expect(document.getElementById(id), `${atributo}=${id}`).not.toBeNull();
    }
  });

  it('tras una búsqueda sin resultados, al volver a haber comandos el primero queda activo', async () => {
    const fixture = TestBed.createComponent(CommandPaletteComponent);
    TestBed.inject(CommandPaletteService).abrir();
    fixture.detectChanges();
    await fixture.whenStable();
    const entrada = document.querySelector<HTMLInputElement>('input[role=combobox]')!;
    const buscar = async (texto: string) => {
      entrada.value = texto;
      entrada.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      await fixture.whenStable();
    };

    await buscar('zzzz-no-existe');
    await buscar('movim');

    const activo = entrada.getAttribute('aria-activedescendant');
    expect(activo).toBeTruthy();
    expect(document.getElementById(activo!)?.getAttribute('role')).toBe('option');
  });

  function prepararBusqueda() {
    const store = TestBed.inject(AppStore);
    store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [P.movimientos.ver, P.cuentas.categorias.listar] });
    store.organization.set({ id: 'org-a', name: 'Organización A' });
    store.remoteState.set('ready');
    store.featureFlagsLoaded.set(true);
    store.categories.set([
      {
        id: 'c-mercado',
        name: 'Mercado',
        type: 2,
        color: '#010101',
        icon: 'shopping',
        parent: null,
        isActive: true,
        createdAt: '',
      },
    ]);
    const fixture = TestBed.createComponent(CommandPaletteComponent);
    const servicio = TestBed.inject(CommandPaletteService);
    return { store, fixture, servicio };
  }
  function resultado(items: readonly ApiMovement[] = []): ApiMovementPage<ApiMovement> {
    return { items, page: 1, size: 8, total: items.length, totalPages: 1, hasNext: false };
  }
  function movimientoMercado(): ApiMovement {
    return {
      id: 'historico',
      date: '2026-01-01',
      kind: MovementKind.expense,
      effect: EconomicEffect.expense,
      flow: CashFlow.outflow,
      amount: {
        original: { amount: '1000', currency: 'COP' },
        base: { amount: '1000', currency: 'COP' },
        rate: '1',
        rateAsOf: '2026-01-01',
      },
      links: { category: 'c-mercado' },
      linkNames: { category: { id: 'c-mercado', name: 'Mercado' } },
      description: 'Compra histórica',
      origin: 0,
      createdAt: '2026-01-01T12:00:00Z',
      reversalOf: null,
      reversedBy: null,
      purchaseApr: null,
    };
  }
  async function esperarBusqueda() {
    await new Promise((resolve) => setTimeout(resolve, 220));
  }

  it('encuentra Mercado y movimientos históricos por categoría sin estar en el arranque', async () => {
    const { store, fixture, servicio } = prepararBusqueda();
    const api = vi
      .spyOn(TestBed.inject(LedgerApi), 'movements')
      .mockImplementation((query) => of(resultado(query.filter ? [movimientoMercado()] : [])));
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    servicio.abrir();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(store.data().movements).toEqual([]);
    const entrada = document.querySelector<HTMLInputElement>('input[role=combobox]')!;
    entrada.value = 'Mercado';
    entrada.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    await esperarBusqueda();
    fixture.detectChanges();
    expect(api).toHaveBeenCalledWith({ page: 1, pageSize: 8, search: 'Mercado' });
    expect(api).toHaveBeenCalledWith({ page: 1, pageSize: 8, filter: { categories: ['c-mercado'] } });
    expect(document.querySelector('[data-value="categoria-c-mercado"]')?.textContent).toContain('Mercado');
    expect(document.querySelector('[data-value="mov-historico"]')?.textContent).toContain('Compra histórica');
    document.querySelector<HTMLButtonElement>('[data-value="mov-historico"]')!.click();
    await fixture.whenStable();
    expect(navegar).toHaveBeenCalledWith(['/movements'], {});
    expect(store.movimiento('historico')?.category).toBe('Mercado');
    expect(store.inspector()?.id).toBe('historico');
  });

  it('descarta respuestas antiguas y no busca movimiento al perder su permiso', async () => {
    const { store, fixture, servicio } = prepararBusqueda();
    const primera = new Subject<ApiMovementPage<ApiMovement>>();
    const api = vi.spyOn(TestBed.inject(LedgerApi), 'movements').mockImplementation(() => primera);
    servicio.abrir();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.buscado.set('Mercado');
    fixture.detectChanges();
    await esperarBusqueda();
    expect(api).toHaveBeenCalled();
    store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [] });
    store.organization.set({ id: 'org-b', name: 'Organización B' });
    fixture.detectChanges();
    primera.next(resultado([movimientoMercado()]));
    primera.complete();
    fixture.detectChanges();
    const contenedor = document.querySelector('[role=listbox]');
    expect(contenedor?.textContent).not.toContain('Compra histórica');
    expect(contenedor?.textContent).not.toContain('Mercado');
    expect(store.movimiento('historico')).toBeUndefined();
    const llamadas = api.mock.calls.length;
    fixture.componentInstance.buscado.set('otro movimiento');
    fixture.detectChanges();
    await esperarBusqueda();
    expect(api.mock.calls).toHaveLength(llamadas);
  });

  it('no presenta una respuesta de la organización anterior al cambiar de organización con permiso', async () => {
    const { store, fixture, servicio } = prepararBusqueda();
    const anterior = new Subject<ApiMovementPage<ApiMovement>>();
    const nueva = new Subject<ApiMovementPage<ApiMovement>>();
    vi.spyOn(TestBed.inject(LedgerApi), 'movements').mockImplementation(() =>
      store.organization()?.id === 'org-a' ? anterior : nueva,
    );
    servicio.abrir();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.buscado.set('Mercado');
    fixture.detectChanges();
    await esperarBusqueda();
    store.remoteState.set('loading');
    store.categories.set([]);
    store.organization.set({ id: 'org-b', name: 'Organización B' });
    fixture.detectChanges();
    store.remoteState.set('ready');
    fixture.detectChanges();
    await esperarBusqueda();
    anterior.next(resultado([movimientoMercado()]));
    anterior.complete();
    nueva.next(resultado([]));
    nueva.complete();
    fixture.detectChanges();
    expect(document.querySelector('[data-value="mov-historico"]')).toBeNull();
    expect(document.querySelector('[data-value="categoria-c-mercado"]')).toBeNull();
    expect(store.movimiento('historico')).toBeUndefined();
  });

  it('diferencia error remoto de una búsqueda vacía', async () => {
    const { fixture, servicio } = prepararBusqueda();
    vi.spyOn(TestBed.inject(LedgerApi), 'movements').mockReturnValue(throwError(() => new Error('offline')));
    servicio.abrir();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.buscado.set('histórico');
    fixture.detectChanges();
    await esperarBusqueda();
    fixture.detectChanges();
    expect(fixture.componentInstance.errorDeBusqueda()).toBe(true);
    expect(document.querySelector('[role=status]')?.textContent).toContain('No se pudo completar');
    expect(document.querySelector('[data-testid=paleta-sin-resultados]')).toBeNull();
  });

  it('el comando de tutorial lanza el recorrido de la página', async () => {
    const iniciar = vi.spyOn(TestBed.inject(TutorialService), 'iniciar').mockResolvedValue();
    const fixture = TestBed.createComponent(CommandPaletteComponent);
    TestBed.inject(CommandPaletteService).abrir();
    fixture.detectChanges();
    await fixture.whenStable();

    const entrada = document.querySelector<HTMLInputElement>('input[role=combobox]');
    entrada!.value = 'recorrido';
    entrada!.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    entrada!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    await new Promise((resolver) => setTimeout(resolver));

    expect(iniciar).toHaveBeenCalledTimes(1);
  });

  it('el comando de tutoriales abre el centro', async () => {
    const iniciar = vi.spyOn(TestBed.inject(TutorialService), 'abrirCentro');
    const fixture = TestBed.createComponent(CommandPaletteComponent);
    TestBed.inject(CommandPaletteService).abrir();
    fixture.detectChanges();
    await fixture.whenStable();

    const entrada = document.querySelector<HTMLInputElement>('input[role=combobox]');
    entrada!.value = 'aprender';
    entrada!.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    entrada!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    await new Promise((resolver) => setTimeout(resolver));

    expect(iniciar).toHaveBeenCalledTimes(1);
  });

  describe('en móvil', () => {
    async function abrirEn(dispositivo: Dispositivo) {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          dispositivoFalso(dispositivo),
          provideRouter([{ path: 'dashboard', children: [] }]),
          { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
          new TransportFalso().proveedor(),
        ],
      });
      const store = TestBed.inject(AppStore);
      store.featureFlags.set(Object.fromEntries(navigation.map((entrada) => [entrada.path, true])));
      store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [P.dashboard.ver, P.movimientos.ver, P.movimientos.crear] });
      const fixture = TestBed.createComponent(CommandPaletteComponent);
      TestBed.inject(CommandPaletteService).abrir();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      return fixture;
    }

    it('usa el marcador corto, sin atajos de teclado ni pie de ayuda', async () => {
      await abrirEn('movil');

      expect(document.querySelector('input[role=combobox]')?.getAttribute('placeholder')).toBe('Buscar o crear…');
      expect(document.querySelectorAll('kbd')).toHaveLength(0);
      expect(document.querySelector('[data-slot=paleta-ayuda]')).toBeNull();
      expect(document.querySelector('[data-slot=paleta-cerrar]')).not.toBeNull();
    });

    it('cada fila tiene icono tintado según su grupo y 48 px de alto', async () => {
      await abrirEn('movil');

      const fila = document.querySelector<HTMLElement>('[data-slot=command-item]')!;
      expect(fila.className).toContain('min-h-12');
      expect(fila.querySelector('[data-slot=paleta-icono]')?.className).toMatch(/bg-\w+-soft/);
    });

    it('el cierre explícito cierra la paleta', async () => {
      const fixture = await abrirEn('movil');
      const servicio = TestBed.inject(CommandPaletteService);

      document.querySelector<HTMLButtonElement>('[data-slot=paleta-cerrar]')!.click();
      fixture.detectChanges();

      expect(servicio.abierto()).toBe(false);
    });

    it('en escritorio conserva el marcador largo, los atajos y el pie', async () => {
      await abrirEn('escritorio');

      expect(document.querySelector('input[role=combobox]')?.getAttribute('placeholder')).toContain('Ctrl+K');
      expect(document.querySelectorAll('kbd').length).toBeGreaterThan(0);
      expect(document.querySelector('[data-slot=paleta-ayuda]')).not.toBeNull();
      expect(document.querySelector('[data-slot=paleta-cerrar]')).toBeNull();
    });
  });
});
