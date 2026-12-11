import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShellComponent } from './shell';
import { FinanceApiClient } from '@core/api';
import { RUNTIME_CONFIG } from '@core/session';
import { provideServiceWorker } from '@angular/service-worker';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import type { TamanoDePantalla } from '@ui/pantalla';

describe('Armazón: el menú y los formularios', () => {
  function montar(tamano: TamanoDePantalla = 'expandido') {
    window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideServiceWorker('ngsw-worker.js', { enabled: false }),
        provideRouter([
          { path: 'dashboard', children: [] },
          { path: 'movements', children: [] },
          { path: 'calendar', children: [] },
        ]),
        pantallaDe(tamano),
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
        { provide: FinanceApiClient, useValue: { session: vi.fn(() => of(null)) } },
      ],
    });
    return TestBed.createComponent(ShellComponent);
  }

  beforeEach(() => TestBed.resetTestingModule());

  it('un solo control abre y cierra, en vez de dos botones con dos significados', () => {
    const componente = montar().componentInstance;

    expect(componente.menuAbierto()).toBe(true);
    componente.alternarMenu();
    expect(componente.menuAbierto()).toBe(false);
    componente.alternarMenu();
    expect(componente.menuAbierto()).toBe(true);
  });

  it('los formularios de operación y valorización no abren también el de movimiento', () => {
    const componente = montar().componentInstance;

    for (const kind of ['investment-operation', 'investment-valuation']) {
      componente.store.form.set({ kind, targetId: 'x' });
      expect(componente.abreFormularioDeMovimiento()).toBe(false);
    }
    componente.store.form.set({ kind: 'expense' });
    expect(componente.abreFormularioDeMovimiento()).toBe(true);
  });

  it.each([
    ['dashboard', 'Inicio'],
    ['calendar', 'Calendario'],
    ['movements', 'Movimientos'],
  ])('la cabecera móvil titula /%s como %s', async (ruta, titulo) => {
    const fixture = montar('compacto');
    await TestBed.inject(Router).navigateByUrl(`/${ruta}`);
    fixture.detectChanges();
    expect(fixture.componentInstance.tituloMovil()).toBe(titulo);
    expect(fixture.nativeElement.querySelector('[data-slot=titulo-de-seccion]').textContent.trim()).toBe(titulo);
  });

  it('fuera de las secciones de navegación la cabecera móvil muestra la marca', () => {
    expect(montar('compacto').componentInstance.tituloMovil()).toBe('Finanzas');
  });

  it('el armazón siempre incluye la barra inferior y el logo', () => {
    const fixture = montar('compacto');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('fin-mobile-navigation')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-slot=topbar] fin-logo')).not.toBeNull();
  });

  it('el botón flotante se oculta al bajar, reaparece al subir y al cambiar de ruta', async () => {
    const fixture = montar('compacto');
    fixture.detectChanges();
    await fixture.whenStable();
    const componente = fixture.componentInstance;
    const desplazarA = (y: number) => {
      Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
      window.dispatchEvent(new Event('scroll'));
    };

    desplazarA(400);
    expect(componente.fabVisible()).toBe(false);
    desplazarA(300);
    expect(componente.fabVisible()).toBe(true);
    desplazarA(500);
    expect(componente.fabVisible()).toBe(false);
    await TestBed.inject(Router).navigateByUrl('/movements');
    expect(componente.fabVisible()).toBe(true);
    desplazarA(0);
  });
});
