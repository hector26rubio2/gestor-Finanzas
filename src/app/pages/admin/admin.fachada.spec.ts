import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdministrationApi } from '@core/api';
import { P } from '@core/modelo';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { RemoteBootstrap } from '@core/session';
import { AppStore } from '@core/state';
import { sesionDe } from '@testing/sesion-de-prueba';
import { AdminFachada } from './admin.fachada';
import { ADMIN_STORE_PROVIDERS } from './admin.providers';
import { AdminStore } from './admin.store';

const usuario = (id: string, rol: string, isActive: boolean, organizationId: string) => ({
  id,
  displayName: id,
  email: `${id}@x.test`,
  isActive,
  lastSeenAt: null,
  roles: [rol],
  capabilities: [],
  memberships: [
    {
      id: id,
      organizationId,
      organizationName: organizationId,
      status: 'Active',
      effectiveCapabilities: [],
      effectivePermissions: [],
      roles: [],
    },
  ],
});

describe('fachada de administración', () => {
  const api = {
    adminUsers: vi.fn(() => of({ items: [], page: 1, size: 10, total: 0, totalPages: 0, hasNext: false })),
  };

  beforeEach(() => {
    vi.useFakeTimers();
    window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
        ...ADMIN_STORE_PROVIDERS,
        AdminFachada,
        { provide: AdministrationApi, useValue: api },
        { provide: RemoteBootstrap, useValue: { pollSession: vi.fn() } },
      ],
    });
    TestBed.inject(AppStore).user.set(
      sesionDe()
        .conCapacidad(P.administracion.ver, P.administracion.usuarios.listar, P.administracion.usuarios.editar)
        .construir(),
    );
    api.adminUsers.mockClear();
  });

  afterEach(() => vi.useRealTimers());

  function sembrar() {
    const store = TestBed.inject(AdminStore);
    store.organizations.set([
      { id: 'o1', name: 'Casa', isActive: true, isDefault: true },
      { id: 'o2', name: 'Oficina', isActive: true, isDefault: false },
    ] as never);
    store.users.set([
      usuario('ana', 'Editor', true, 'o1'),
      usuario('luis', 'Consultor', false, 'o1'),
      usuario('eva', 'Editor', true, 'o2'),
    ] as never);
    return TestBed.inject(AdminFachada);
  }

  it('lista solo los miembros de la organización elegida', () => {
    const fachada = sembrar();
    expect(fachada.miembros().map((u) => u.id)).toEqual(['ana', 'luis']);
    fachada.organizacionId.set('o2');
    expect(fachada.miembros().map((u) => u.id)).toEqual(['eva']);
  });

  it('filtra por rol y por estado y limpia los filtros', () => {
    const fachada = sembrar();
    fachada.filtroRol.set('Consultor');
    expect(fachada.miembros().map((u) => u.id)).toEqual(['luis']);
    fachada.filtroRol.set('');
    fachada.filtroEstado.set('activos');
    expect(fachada.miembros().map((u) => u.id)).toEqual(['ana']);
    expect(fachada.hayFiltros()).toBe(true);
    fachada.limpiarFiltros();
    expect(fachada.miembros().length).toBe(2);
    expect(fachada.hayFiltros()).toBe(false);
  });

  it('la búsqueda espera un instante y consulta al servidor una sola vez', () => {
    const fachada = sembrar();
    fachada.buscar('an');
    fachada.buscar('ana');
    vi.advanceTimersByTime(299);
    expect(api.adminUsers).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2);
    expect(api.adminUsers).toHaveBeenCalledTimes(1);
    expect(api.adminUsers).toHaveBeenCalledWith(1, 10, 'ana');
  });

  it('elige y suelta usuario; volver al inicio cierra la sección y la ficha', () => {
    const fachada = sembrar();
    fachada.abrirSeccion('users');
    fachada.elegirUsuario('ana');
    expect(fachada.seccionAbierta()).toBe(true);
    expect(fachada.usuario()?.id).toBe('ana');
    fachada.volverAlInicio();
    expect(fachada.seccionAbierta()).toBe(false);
    expect(fachada.usuario()).toBeNull();
  });

  it('sin cambios pendientes se puede salir; con cambios espera confirmación', async () => {
    const fachada = sembrar();
    expect(fachada.puedeSalir()).toBe(true);
    const store = TestBed.inject(AdminStore);
    store.setUserActive(store.users()[0], false);
    const respuesta = fachada.puedeSalir() as Promise<boolean>;
    expect(fachada.leaving()).not.toBeNull();
    fachada.resolverSalida(false);
    await expect(respuesta).resolves.toBe(false);
    expect(fachada.leaving()).toBeNull();
  });

  it('lista vacía sin búsqueda ni filtros dice que la organización no tiene usuarios', () => {
    const fachada = sembrar();
    TestBed.inject(AdminStore).users.set([]);
    expect(fachada.miembros()).toEqual([]);
    expect(fachada.claveDeListaVacia()).toBe('admin.users.noMembers');
  });

  it('lista vacía con texto de búsqueda o filtro dice que nadie coincide', () => {
    const fachada = sembrar();
    fachada.organizacionId.set('o3');
    fachada.busqueda.set('zz');
    expect(fachada.claveDeListaVacia()).toBe('admin.users.noResults');
    fachada.busqueda.set('');
    fachada.filtroEstado.set('activos');
    expect(fachada.claveDeListaVacia()).toBe('admin.users.noResults');
  });
});
