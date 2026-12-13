import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { P } from '@core/modelo';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AppStore, navigation } from '@core/state';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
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
