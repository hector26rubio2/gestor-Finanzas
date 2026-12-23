import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdministrationApi, ApiAdminRole, ApiAdminUser } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { RemoteBootstrap } from '@core/session';
import { AppStore, CAPABILITIES } from '@core/state';
import { ADMIN_STORE_PROVIDERS } from '@pages/admin/admin.providers';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminCommands } from '@pages/admin/stores/admin-commands';
import { RolesTabComponent } from './roles-tab';

const rol = (id: string, parcial: Partial<ApiAdminRole> = {}): ApiAdminRole => ({
  id,
  name: `Rol ${id}`,
  description: null,
  organizationId: 'o1',
  capabilities: [],
  permissions: ['movimientos.ver', 'movimientos.crear', 'cuentas.ver'],
  isSystem: false,
  isActive: true,
  ...parcial,
});

const persona = (id: string, roles: ApiAdminRole[]): ApiAdminUser => ({
  id,
  displayName: `Persona ${id}`,
  email: `${id}@finanzas.local`,
  isActive: true,
  lastSeenAt: null,
  roles: roles.map((r) => r.name),
  capabilities: [],
  memberships: [
    {
      id: `m-${id}`,
      organizationId: 'o1',
      organizationName: 'Finanzas',
      status: 'Active',
      effectiveCapabilities: [],
      effectivePermissions: [],
      roles,
    },
  ],
});

function montar() {
  window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
  const toast = { set: vi.fn() };
  const adminRoles = vi.fn();
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      ...ADMIN_STORE_PROVIDERS,
      { provide: AdministrationApi, useValue: { adminRoles } },
      { provide: RemoteBootstrap, useValue: { pollSession: vi.fn() } },
      {
        provide: AppStore,
        useValue: {
          runtime: { mode: 'api' },
          organization: () => ({ id: 'o1' }),
          toast,
          featureFlagsLoaded: () => false,
        },
      },
      { provide: CAPABILITIES, useValue: { allows: () => true } },
    ],
  });
  const store = TestBed.inject(AdminStore);
  const comandos = TestBed.inject(AdminCommands);
  const pestana = TestBed.createComponent(RolesTabComponent).componentInstance.f;
  return { store, comandos, pestana, toast, adminRoles };
}

describe('Administración: roles', () => {
  beforeEach(() => vi.clearAllMocks());

  it('espera la organización antes de habilitar la creación de roles', () => {
    const { store, pestana } = montar();
    expect(pestana.puedeCrear()).toBe(true);
    expect(pestana.puedeAbrirCreacion()).toBe(false);
    store.organizations.set([{ id: 'o1', name: 'Finanzas' } as import('@core/api').ApiAdminOrganization]);
    expect(pestana.puedeAbrirCreacion()).toBe(true);
    pestana.editing.set(rol('r1'));
    expect(pestana.puedeAbrirCreacion()).toBe(false);
  });

  it('las filas traen miembros, cantidad de permisos y estado', () => {
    const { store, pestana } = montar();
    const colaborador = rol('r1');
    store.roles.set([colaborador, rol('r2', { isActive: false, permissions: ['cuentas.ver'] })]);
    store.users.set([persona('a', [colaborador]), persona('b', [colaborador])]);

    const [r1, r2] = pestana.rows();

    expect(r1.members).toBe(2);
    expect(r1.permissionCount).toBe(3);
    expect(r2.members).toBe(0);
    expect(r2.permissionCount).toBe(1);
    expect(r1.active).not.toBe(r2.active);
  });

  it('los recursos de un rol son los módulos distintos de sus permisos, ordenados', () => {
    const { pestana } = montar();

    expect(pestana.resourcesOf(rol('r1'))).toEqual(['cuentas', 'movimientos']);
  });

  it('agrupa los permisos del rol seleccionado y filtra por modulo o accion sin cambiarlos', () => {
    const { store, pestana } = montar();
    const seleccionado = rol('r1', {
      permissions: ['movimientos.ver', 'movimientos.crear', 'cuentas.ver', 'cuentas.ver'],
    });
    store.roles.set([seleccionado, rol('r2', { permissions: ['calendario.ver'] })]);
    pestana.revisarRol('r1');
    expect(pestana.permisosDelRol().map(({ id, acciones }) => [id, acciones.length])).toEqual([
      ['cuentas', 1],
      ['movimientos', 2],
    ]);
    pestana.filtroDePermisos.set('CREAR');
    expect(pestana.permisosDelRol().flatMap((g) => g.acciones.map((a) => a.code))).toEqual(['movimientos.crear']);
    expect(pestana.rolSeleccionado()?.permissions).toEqual(seleccionado.permissions);
    pestana.revisarRol('r2');
    expect(pestana.filtroDePermisos()).toBe('');
    store.roles.set([]);
    expect(pestana.rolSeleccionado()).toBeNull();
    expect(pestana.permisosDelRol()).toEqual([]);
  });

  it('un rol en uso no se puede borrar: avisa cuántas personas lo tienen y no abre la confirmación', () => {
    const { store, pestana, toast } = montar();
    const colaborador = rol('r1');
    store.roles.set([colaborador]);
    store.users.set([persona('a', [colaborador])]);

    pestana.pedirBorrado(colaborador);

    expect(pestana.deleting()).toBeNull();
    expect(toast.set).toHaveBeenCalledTimes(1);
    expect(toast.set.mock.calls[0][0]).toContain('1');
  });

  it('un rol sin nadie sí pide confirmación', () => {
    const { store, pestana } = montar();
    const libre = rol('r9');
    store.roles.set([libre]);

    pestana.pedirBorrado(libre);

    expect(pestana.deleting()).toBe(libre);
  });

  it('confirmar borra el rol libre y avisa que quedó', async () => {
    const { store, comandos, pestana, toast } = montar();
    const libre = rol('r9');
    store.roles.set([libre]);
    const borrar = vi.spyOn(comandos, 'eliminarRol').mockResolvedValue(undefined);
    pestana.pedirBorrado(libre);

    await pestana.confirmDelete();

    expect(borrar).toHaveBeenCalledWith(libre);
    expect(pestana.deleting()).toBeNull();
    expect(toast.set.mock.calls.at(-1)?.[0]).toContain('Rol r9');
  });

  it('si el servidor falla avisa con el motivo y el rol sigue en la lista', async () => {
    const { store, comandos, pestana, toast } = montar();
    const libre = rol('r9');
    store.roles.set([libre]);
    vi.spyOn(comandos, 'eliminarRol').mockRejectedValue(new Error('No se puede borrar'));
    pestana.pedirBorrado(libre);

    await pestana.confirmDelete();

    expect(toast.set.mock.calls.at(-1)?.[0]).toContain('No se puede borrar');
    expect(store.roles()).toHaveLength(1);
  });

  it('aunque alguien lo asigne mientras se confirma, un rol en uso no se borra', async () => {
    const { store, comandos, pestana } = montar();
    const libre = rol('r9');
    store.roles.set([libre]);
    const borrar = vi.spyOn(comandos, 'eliminarRol').mockResolvedValue(undefined);
    pestana.pedirBorrado(libre);
    store.users.set([persona('a', [libre])]);

    await pestana.confirmDelete();

    expect(borrar).not.toHaveBeenCalled();
  });

  it('abrir y cerrar la hoja de edición deja los estados limpios', () => {
    const { pestana } = montar();
    const colaborador = rol('r1');

    pestana.editing.set(colaborador);
    pestana.creating.set(true);
    pestana.closeSheet();

    expect(pestana.editing()).toBeNull();
    expect(pestana.creating()).toBe(false);
  });

  it('consulta la organizacion de cabecera y descarta una respuesta anterior fuera de orden', async () => {
    const { store, adminRoles } = montar();
    store.organizations.set([{ id: 'o1', name: 'Alfa' } as never, { id: 'o2', name: 'Beta' } as never]);
    const anterior = new Subject<{ items: ApiAdminRole[]; page: number; total: number }>();
    adminRoles
      .mockReturnValueOnce(anterior)
      .mockReturnValueOnce(of({ items: [rol('r2', { organizationId: 'o2' })], page: 1, total: 1 }));

    const consultaAnterior = store.cargarRoles(2);
    store.organizacionId.set('o2');
    await store.cargarRoles(1);
    anterior.next({ items: [rol('r1')], page: 2, total: 6 });
    await consultaAnterior;

    expect(adminRoles.mock.calls).toEqual([
      [2, store.rolesSize, 'o1'],
      [1, store.rolesSize, 'o2'],
    ]);
    expect(store.roles().map((r) => r.id)).toEqual(['r2']);
    expect(store.rolesPage()).toBe(1);
    expect(store.rolesTotal()).toBe(1);
  });

  it('la tabla no agrega un segundo filtro de organizacion', () => {
    const { pestana } = montar();
    expect(pestana.columns().find((col) => col.key === 'organization')?.facet).toBeUndefined();
  });

  it('la fila móvil muestra la organización para distinguir roles homónimos', () => {
    const { store, pestana } = montar();
    store.roles.set([rol('r1', { name: 'Beta', description: 'Acceso total', organizationName: 'Alfa' })]);

    expect(pestana.filasMovil()[0].subtitulo).toContain('Alfa');
    expect(pestana.filasMovil()[0].subtitulo).toContain('Acceso total');
  });

  it('el resumen del paginador cuenta el total de roles y no los de la página', () => {
    const { store, pestana } = montar();
    store.roles.set([rol('r1'), rol('r2')]);
    store.rolesTotal.set(48);

    expect(pestana.resumen()).toContain('48');
  });
});
