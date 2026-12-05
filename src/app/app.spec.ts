import { TestBed } from '@angular/core/testing';
import { Router, Routes, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppComponent } from './app';
import { FinanceApiClient } from '@core/api';
import { P, RUNTIME_CONFIG } from '@core/session';
import { AppStore, navigation } from '@core/state';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';

describe('AppComponent y la pantalla de entrada', () => {
  function montar(rutas?: Routes) {
    window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          rutas ?? [
            { path: 'login', children: [] },
            { path: 'dashboard', children: [] },
            { path: 'movements', children: [] },
          ],
        ),
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
        { provide: FinanceApiClient, useValue: { session: vi.fn(() => of(null)) } },
      ],
    });
    const store = TestBed.inject(AppStore);
    store.featureFlags.set(Object.fromEntries(navigation.map((entrada) => [entrada.path, true])));
    store.featureFlagsLoaded.set(true);
    store.remoteState.set('ready');
    return TestBed.createComponent(AppComponent);
  }

  beforeEach(() => TestBed.resetTestingModule());

  it('no envuelve el login con el armazón, aunque ya haya usuario', async () => {
    const fixture = montar();
    const store = TestBed.inject(AppStore);
    store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [P.dashboard.ver] });

    await TestBed.inject(Router).navigateByUrl('/login');
    fixture.detectChanges();

    expect(fixture.componentInstance.enLogin()).toBe(true);
    expect(fixture.nativeElement.querySelector('aside')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-slot="topbar"]')).toBeNull();
  });

  it('fuera del login el armazón vuelve', async () => {
    const fixture = montar();
    const store = TestBed.inject(AppStore);
    store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [P.dashboard.ver] });

    await TestBed.inject(Router).navigateByUrl('/dashboard');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.enLogin()).toBe(false);
    expect(fixture.nativeElement.querySelector('aside')).not.toBeNull();
  });

  it('muestra una pantalla de carga solo durante navegaciones lentas', async () => {
    let resolver!: (permitir: boolean) => void;
    const acceso = new Promise<boolean>((resolve) => (resolver = resolve));
    const fixture = montar([
      { path: 'login', children: [] },
      { path: 'dashboard', children: [] },
      { path: 'movements', canActivate: [() => acceso], children: [] },
    ]);
    const store = TestBed.inject(AppStore);
    store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [P.movimientos.ver] });
    fixture.detectChanges();
    await fixture.whenStable();

    const navigation = TestBed.inject(Router).navigateByUrl('/movements');
    await new Promise((resolve) => setTimeout(resolve, 160));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-route-loading]')).not.toBeNull();

    resolver(true);
    await navigation;
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-route-loading]')).toBeNull();
  });

  it('al resolverse la sesión sobre /login se sale a la primera ruta permitida', async () => {
    const fixture = montar();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/login');
    fixture.detectChanges();

    const store = TestBed.inject(AppStore);
    store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [P.movimientos.ver] });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(router.url).toBe('/movements');
  });
});

describe('AppComponent y el menú', () => {
  function montar() {
    window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'dashboard', children: [] }]),
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
        { provide: FinanceApiClient, useValue: { session: vi.fn(() => of(null)) } },
      ],
    });
    return TestBed.createComponent(AppComponent);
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
});
