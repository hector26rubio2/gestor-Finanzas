import secciones from '../../../../scripts/fixtures/secciones.json';
import { seccionesPermitidas } from '../../shell/secciones-permitidas';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError, FinanceApiClient } from '@core/api/api-client';
import { P } from '../modelo/permissions';
import { RemoteBootstrap } from './remote-bootstrap';
import { RUNTIME_CONFIG } from '../arranque/runtime';
import { CAPABILITIES, AppStore, FEATURES, navigation } from '@core/state/store';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import { arranqueDe } from '@testing/arranque-de-prueba';

describe('permisos granulares', () => {
  beforeEach(() => {
    window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
    TestBed.resetTestingModule();
  });

  it('cada entrada de navegación pide el permiso «ver» de su recurso', () => {
    const esperado: Record<string, string> = secciones;
    expect(navigation.map((n) => n.path).sort()).toEqual(Object.keys(esperado).sort());
    for (const entrada of navigation) {
      expect(entrada.capability).toBe(esperado[entrada.path]);
      expect(entrada.capability.endsWith('.ver')).toBe(true);
    }
  });

  it.each(Object.entries(secciones))('menú de %s con y sin permiso o bandera', (ruta, permiso) => {
    const store = TestBed.inject(AppStore);
    const menu = TestBed.runInInjectionContext(() => seccionesPermitidas());
    const permisos = (capabilities: string[]) =>
      store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: ['sesion.ver', ...capabilities] });
    const activas = Object.fromEntries(
      Object.keys(secciones)
        .filter((k) => k !== 'admin')
        .map((k) => [k, true]),
    );
    store.featureFlagsLoaded.set(true);
    store.featureFlags.set(activas);
    permisos([ruta === 'admin' ? P.administracion.organizacion.gestionar : permiso]);
    expect(menu().map((n) => n.path)).toEqual([ruta]);
    permisos(Object.values(secciones).filter((p) => p !== permiso));
    expect(menu().some((n) => n.path === ruta)).toBe(false);
    permisos([ruta === 'admin' ? P.administracion.organizacion.gestionar : permiso]);
    store.featureFlags.set({ ...activas, [ruta]: false });
    expect(menu().some((n) => n.path === ruta)).toBe(ruta === 'admin');
    store.featureFlags.set({});
    expect(menu().some((n) => n.path === ruta)).toBe(ruta === 'admin');
  });

  it('los códigos respetan la convención recurso.subrecurso.accion', () => {
    const acciones = [
      'ver',
      'listar',
      'crear',
      'editar',
      'eliminar',
      'deshabilitar',
      'exportar',
      'acceder',
      'gestionar',
    ];
    const recorrer = (nodo: unknown): string[] =>
      typeof nodo === 'string' ? [nodo] : Object.values(nodo as Record<string, unknown>).flatMap(recorrer);

    const codigos = recorrer(P);
    expect(codigos.length).toBeGreaterThan(60);
    for (const codigo of codigos) {
      expect(codigo).toBe(codigo.toLowerCase());
      expect(codigo).not.toMatch(/[áéíóúñ]/);
      const partes = codigo.split('.');
      expect(partes.length).toBeGreaterThanOrEqual(2);
      if (Object.values(P.administracion.roles.delegar).some((delegacion) => delegacion === codigo)) {
        expect(partes.slice(0, -1)).toEqual(['administracion', 'roles', 'delegar']);
      } else expect(acciones).toContain(partes[partes.length - 1]);
    }
  });

  it('un rol con permisos heredados no ve Administración sin delegación vigente', () => {
    const store = TestBed.inject(AppStore);
    const menu = TestBed.runInInjectionContext(() => seccionesPermitidas());
    store.featureFlagsLoaded.set(true);
    store.user.set({
      ...USUARIO_DE_PRUEBA,
      capabilities: [P.administracion.ver, P.administracion.plataforma.acceder],
    });
    expect(menu().some((entrada) => entrada.path === 'admin')).toBe(false);
  });

  it.each(Object.values(P.administracion.roles.delegar))(
    'muestra Administración únicamente por la delegación vigente %s',
    (codigo) => {
      const store = TestBed.inject(AppStore);
      const menu = TestBed.runInInjectionContext(() => seccionesPermitidas());
      store.featureFlagsLoaded.set(true);
      store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [codigo] });
      expect(menu().map((n) => n.path)).toEqual(['admin']);
      store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [] });
      expect(menu()).toEqual([]);
    },
  );

  it('no hay dos códigos repetidos', () => {
    const recorrer = (nodo: unknown): string[] =>
      typeof nodo === 'string' ? [nodo] : Object.values(nodo as Record<string, unknown>).flatMap(recorrer);
    const codigos = recorrer(P);
    expect(new Set(codigos).size).toBe(codigos.length);
  });

  it('allows compara contra los permisos que trae la sesión', () => {
    const store = TestBed.inject(AppStore);
    const caps = TestBed.inject(CAPABILITIES);
    store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [P.movimientos.ver] });

    expect(caps.allows(P.movimientos.ver)).toBe(true);
    expect(caps.allows(P.movimientos.crear)).toBe(false);
    expect(caps.allows(P.cuentas.ver)).toBe(false);
  });
});

describe('banderas de funcionalidad', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('contra la API, mientras el catálogo no llegue, nada abre', () => {
    window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'https://api.example.test' };
    const store = TestBed.inject(AppStore);
    const features = TestBed.inject(FEATURES);

    expect(store.featureFlagsLoaded()).toBe(false);
    expect(features.enabled('movements')).toBe(false);

    store.featureFlagsLoaded.set(true);
    expect(features.enabled('movements')).toBe(false);
    expect(features.enabled('admin')).toBe(false);
    store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: ['superadmin'] });
    expect(features.enabled('admin')).toBe(true);
    store.featureFlags.set({ movements: false });
    expect(features.enabled('movements')).toBe(false);
  });
});

describe('sesión sin permisos', () => {
  const sesionSinPermisos = {
    user: { id: 'u1', displayName: 'Sin permisos', email: 'sin@example.test', isActive: true },
    organization: { id: 'o1', name: 'Personal', slug: 'personal', baseCurrency: 'COP', isActive: true, createdAt: '' },
    capabilities: [],
    organizations: [],
    expiresAt: '',
    permissions: [] as string[],
  };

  beforeEach(() => TestBed.resetTestingModule());

  it('lo dice en vez de dejar la aplicación vacía en silencio', async () => {
    const api = { bootstrap: vi.fn(() => of(arranqueDe(sesionSinPermisos))) };
    TestBed.configureTestingModule({
      providers: [
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test' } },
        { provide: FinanceApiClient, useValue: api },
      ],
    });

    await TestBed.inject(RemoteBootstrap).initialize();

    const store = TestBed.inject(AppStore);
    expect(store.remoteState()).toBe('error');
    expect(store.remoteError()).toContain('permisos');
    expect(store.user()).toBeNull();
  });

  it('un 401 sigue tratándose como visitante anónimo, no como error', async () => {
    const api = {
      bootstrap: vi.fn(() => throwError(() => new ApiRequestError(401, { status: 401, title: 'Unauthorized' }))),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test' } },
        { provide: FinanceApiClient, useValue: api },
      ],
    });

    await TestBed.inject(RemoteBootstrap).initialize();
    expect(TestBed.inject(AppStore).remoteState()).toBe('anonymous');
  });
});
