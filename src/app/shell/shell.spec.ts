import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShellComponent } from './shell';
import { FinanceApiClient } from '@core/api';
import { RUNTIME_CONFIG } from '@core/session';
import { provideServiceWorker } from '@angular/service-worker';

describe('Armazón: el menú y los formularios', () => {
  function montar() {
    window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideServiceWorker('ngsw-worker.js', { enabled: false }),
        provideRouter([{ path: 'dashboard', children: [] }]),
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
});
