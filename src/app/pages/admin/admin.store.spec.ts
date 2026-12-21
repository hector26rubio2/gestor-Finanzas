import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdministrationApi, ApiAdminOrganization, ApiAdminRole, ApiAdminUser, ApiPage } from '@core/api';
import { P } from '@core/modelo';
import { RemoteBootstrap } from '@core/session';
import { CAPABILITIES, AppStore } from '@core/state';
import { AdminStore } from './admin.store';
import { ADMIN_STORE_PROVIDERS } from './admin.providers';
import { AdminCommands } from '@pages/admin/stores/admin-commands';
import { AdminFlagsStore } from '@pages/admin/stores/admin-flags.store';
import { AdminPermissionsStore } from '@pages/admin/stores/admin-permissions.store';

const role = (over: Partial<ApiAdminRole> = {}): ApiAdminRole => ({
  id: 'r1',
  name: 'Colaborador',
  description: null,
  organizationId: 'o1',
  capabilities: [],
  permissions: ['movimientos.ver'],
  isSystem: false,
  isActive: true,
  ...over,
});

const user = (over: Partial<ApiAdminUser> = {}): ApiAdminUser => ({
  id: 'u1',
  displayName: 'Daniel Ríos',
  email: 'daniel@finanzas.local',
  isActive: true,
  lastSeenAt: null,
  roles: ['Colaborador'],
  capabilities: [],
  memberships: [
    {
      id: 'm1',
      organizationId: 'o1',
      organizationName: 'Finanzas',
      status: 'Active',
      effectiveCapabilities: [],
      effectivePermissions: ['movimientos.ver'],
      roles: [role()],
    },
  ],
  ...over,
});

const organization = (over: Partial<ApiAdminOrganization> = {}): ApiAdminOrganization => ({
  id: 'o1',
  name: 'Finanzas',
  slug: 'finanzas',
  baseCurrency: 'COP',
  isActive: true,
  isDefault: true,
  memberCount: 1,
  createdAt: '2026-01-01T00:00:00Z',
  ...over,
});

describe('AdminStore', () => {
  const calls: string[] = [];
  const api = {
    adminOrganizations: vi.fn(() =>
      of<ApiPage<ApiAdminOrganization>>({
        items: [organization()],
        page: 1,
        size: 100,
        total: 1,
        totalPages: 1,
        hasNext: false,
      }),
    ),
    setAdminUserActive: vi.fn(() => of(undefined)),
    assignAdminUserRoles: vi.fn(() => of(undefined)),
    setAdminRoleActive: vi.fn(() => of(undefined)),
    addAdminOrganizationMember: vi.fn(() => of(undefined)),
    moveAdminUserOrganization: vi.fn(() => of(undefined)),
    adminRoles: vi.fn(() => of({ items: [role({ id: 'rd', name: 'Destino', organizationId: 'o2' })] })),
    updateAdminFeatureFlag: vi.fn(),
    updateAdminOrganization: vi.fn(),
    setDefaultAdminOrganization: vi.fn(),
    adminUsers: vi.fn(() => of({ items: [user()], page: 1, size: 25, total: 1, totalPages: 1, hasNext: false })),
    saveAdminRole: vi.fn(),
  };
  const pollSession = vi.fn(() => Promise.resolve());
  const toast = { set: vi.fn() };

  function create(permite: (permiso: string) => boolean = () => true): AdminStore {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        ...ADMIN_STORE_PROVIDERS,
        { provide: AdministrationApi, useValue: api },
        { provide: RemoteBootstrap, useValue: { pollSession } },
        { provide: AppStore, useValue: { runtime: { mode: 'api' }, toast, organization: () => ({ id: 'o1' }) } },
        { provide: CAPABILITIES, useValue: { allows: permite } },
      ],
    });
    const store = TestBed.inject(AdminStore);
    store.users.set([user()]);
    store.organizations.set([organization(), organization({ id: 'o2', name: 'Equipo', isDefault: false })]);
    store.roles.set([role()]);
    return store;
  }

  beforeEach(() => {
    calls.length = 0;
    vi.clearAllMocks();
    api.adminUsers.mockReturnValue(of({ items: [user()], page: 1, size: 25, total: 1, totalPages: 1, hasNext: false }));
  });

  it('puebla los usuarios de la sesión mientras otra lectura inicial aún no responde', async () => {
    const store = create((permiso) => permiso === P.administracion.organizacion.gestionar);
    store.users.set([]);
    const respuesta = new Subject<ApiPage<ApiAdminOrganization>>();
    api.adminOrganizations.mockReturnValueOnce(respuesta);
    const cargando = store.cargar();
    await vi.waitFor(() => expect(store.users().map((persona) => persona.id)).toEqual(['u1']));
    expect(store.loading()).toBe(true);
    respuesta.error(new Error('sin respuesta del catálogo'));
    await cargando;
    expect(store.loadFailed()).toBe(true);
    expect(store.users().map((persona) => persona.id)).toEqual(['u1']);
    expect(store.organizacionActual()?.id).toBe('o1');
  });

  it('un interruptor pulsado dos veces no deja nada pendiente', () => {
    const store = create();
    const daniel = store.users()[0];

    store.setUserActive(daniel, false);
    expect(store.count()).toBe(1);
    expect(store.isUserActive(daniel)).toBe(false);

    store.setUserActive(daniel, true);
    expect(store.count()).toBe(0);
    expect(store.dirty()).toBe(false);
  });

  it('anotar cambios no llama al servidor', () => {
    const store = create();
    const daniel = store.users()[0];

    store.setUserActive(daniel, false);
    store.setUserRole(daniel, 'r2');
    store.setRoleActive(store.roles()[0], false);

    expect(api.setAdminUserActive).not.toHaveBeenCalled();
    expect(api.assignAdminUserRoles).not.toHaveBeenCalled();
    expect(api.setAdminRoleActive).not.toHaveBeenCalled();
    expect(store.count()).toBe(3);
  });

  it('guardar aplica todo junto, relee la lista de personas una vez y refresca la sesión una vez', async () => {
    const store = create();
    const daniel = store.users()[0];
    store.setUserActive(daniel, false);
    store.setUserRole(daniel, 'r2');

    await TestBed.inject(AdminCommands).guardarBorrador();

    expect(api.setAdminUserActive).toHaveBeenCalledWith('u1', false);
    expect(api.assignAdminUserRoles).toHaveBeenCalledWith('u1', 'o1', ['r2']);
    expect(api.adminUsers).toHaveBeenCalledTimes(1);
    expect(pollSession).toHaveBeenCalledTimes(1);
    expect(store.dirty()).toBe(false);
    expect(store.failures()).toEqual([]);
  });

  it('un cambio que falla se queda en el borrador con su motivo y los demás se aplican', async () => {
    const store = create();
    const daniel = store.users()[0];
    api.setAdminUserActive.mockReturnValueOnce(throwError(() => new Error('sin permiso')));
    store.setUserActive(daniel, false);
    store.setUserRole(daniel, 'r2');

    await TestBed.inject(AdminCommands).guardarBorrador();

    expect(store.count()).toBe(1);
    expect(store.changes()[0].kind).toBe('userActive');
    expect(store.failures()).toHaveLength(1);
    expect(store.failures()[0].reason).toBe('sin permiso');
    expect(api.assignAdminUserRoles).toHaveBeenCalledTimes(1);
  });

  it('activar una organización va antes de fijarla como predeterminada y desactivar va después', async () => {
    const store = create();
    const orden: string[] = [];
    const estado: Record<string, ApiAdminOrganization> = {
      o1: organization(),
      o2: organization({ id: 'o2', name: 'Equipo', isDefault: false, isActive: false }),
    };
    api.updateAdminOrganization.mockImplementation((id: string, body: { isActive: boolean }) => {
      orden.push(`active:${id}:${body.isActive}`);
      estado[id] = { ...estado[id], isActive: body.isActive };
      return of(estado[id]);
    });
    api.setDefaultAdminOrganization.mockImplementation((id: string) => {
      orden.push(`default:${id}`);
      for (const key of Object.keys(estado)) estado[key] = { ...estado[key], isDefault: key === id };
      return of(estado[id]);
    });
    store.organizations.set(Object.values(estado));

    store.setOrganizationActive(store.organizations()[1], true);
    store.setDefaultOrganization(store.organizations()[1]);
    store.setOrganizationActive(store.organizations()[0], false);
    await TestBed.inject(AdminCommands).guardarBorrador();

    expect(orden).toEqual(['active:o2:true', 'default:o2', 'active:o1:false']);
    expect(store.organizations().find((o) => o.id === 'o2')?.isDefault).toBe(true);
    expect(store.organizations().find((o) => o.id === 'o1')?.isDefault).toBe(false);
  });

  it('mudar a alguien descarta lo demás anotado para esa persona', () => {
    const store = create();
    const daniel = store.users()[0];
    store.setUserActive(daniel, false);
    store.setUserRole(daniel, 'r2');
    TestBed.inject(AdminFlagsStore).setFlag('calendar', 'o1', daniel.id, false);

    store.setUserOrganization(daniel, 'o2');

    expect(
      store
        .changes()
        .map((c) => c.kind)
        .sort(),
    ).toEqual(['userActive', 'userOrganization']);
    expect(store.hasPendingMove(daniel)).toBe(true);
    store.setUserRole(daniel, 'r2');
    expect(store.count()).toBe(2);
  });

  it('conserva el borrador del traslado sin rol y no agrega al usuario', async () => {
    const store = create();
    store.setUserOrganization(store.users()[0], 'o2', true);
    await TestBed.inject(AdminCommands).guardarBorrador();
    expect(store.dirty()).toBe(true);
    expect(api.addAdminOrganizationMember).not.toHaveBeenCalled();
    expect(api.moveAdminUserOrganization).not.toHaveBeenCalled();
  });

  it('un fallo de Roles anterior no termina la carga del nuevo ámbito', async () => {
    const store = create();
    const anterior = new Subject<{ items: ApiAdminRole[] }>();
    const actual = new Subject<{ items: ApiAdminRole[]; page: number; total: number }>();
    api.adminRoles.mockReturnValueOnce(anterior).mockReturnValueOnce(actual);
    const primera = store.cargarRoles(1);
    store.organizacionId.set('o2');
    const segunda = store.cargarRoles(1);
    anterior.error(new Error('anterior'));
    await primera;
    expect(store.loading()).toBe(true);
    expect(store.falloRoles()).toBe(false);
    actual.next({ items: [role({ id: 'nuevo', organizationId: 'o2' })], total: 1, page: 1 });
    await segunda;
    expect(store.roles().map((r) => r.id)).toEqual(['nuevo']);
    expect(store.loading()).toBe(false);
  });

  it('envia el traslado y el rol valido de destino en una sola operacion', async () => {
    const store = create();
    const daniel = store.users()[0];
    await store.cargarRolesDe('o2');
    store.setUserOrganization(daniel, 'o2');

    store.setUserRole(daniel, 'r1');
    expect(store.userRoleIds(daniel)).toEqual([]);
    store.setUserRole(daniel, 'rd');
    expect(store.userRoleIds(daniel)).toEqual(['rd']);
    expect(store.count()).toBe(1);
    expect(api.moveAdminUserOrganization).not.toHaveBeenCalled();
    await TestBed.inject(AdminCommands).guardarBorrador();
    expect(api.moveAdminUserOrganization).toHaveBeenCalledExactlyOnceWith(daniel.id, 'o2', 'rd');
    expect(api.assignAdminUserRoles).not.toHaveBeenCalled();
    expect(api.addAdminOrganizationMember).not.toHaveBeenCalled();
    expect(store.dirty()).toBe(false);
  });

  it('separa el rol actual del traslado y solo ofrece roles activos concedibles del destino', async () => {
    const store = create((permiso) => permiso !== 'permiso.no.concedible');
    const daniel = store.users()[0];
    store.organizacionId.set('o2');
    api.adminRoles.mockReturnValueOnce(
      of({
        items: [
          role({ id: 'rd', name: 'Destino', organizationId: 'o2' }),
          role({ id: 'inactivo', name: 'Inactivo', organizationId: 'o2', isActive: false }),
          role({ id: 'otro-org', name: 'Otro ámbito', organizationId: 'o3' }),
          role({
            id: 'no-concedible',
            name: 'No concedible',
            organizationId: 'o2',
            permissions: ['permiso.no.concedible'],
          }),
        ],
      }),
    );
    await store.cargarRolesDe('o2');
    expect(store.userOrganizationId(daniel)).toBe('o1');
    store.setUserDestination(daniel, 'o2');
    expect(store.userCurrentRoleIds(daniel)).toEqual(['r1']);
    expect(store.currentEffectivePermissions(daniel)).toEqual(['movimientos.ver']);
    expect(store.rolesDeTraslado(daniel).map((r) => r.id)).toEqual(['rd']);
    store.setUserCurrentRole(daniel, 'rd');
    store.setUserDestinationRole(daniel, 'inactivo');
    store.setUserDestinationRole(daniel, 'otro-org');
    store.setUserDestinationRole(daniel, 'no-concedible');
    expect(store.userDestinationRoleId(daniel)).toBeNull();
    store.setUserDestinationRole(daniel, 'rd');
    expect(store.userDestinationRoleId(daniel)).toBe('rd');
    expect(store.userCurrentRoleIds(daniel)).toEqual(['r1']);
    expect(store.count()).toBe(1);
    await TestBed.inject(AdminCommands).guardarBorrador();
    expect(api.moveAdminUserOrganization).toHaveBeenCalledExactlyOnceWith(daniel.id, 'o2', 'rd');
    expect(api.assignAdminUserRoles).not.toHaveBeenCalled();
    expect(api.addAdminOrganizationMember).not.toHaveBeenCalled();
  });

  it('cancelar el destino conserva el rol actual y no envía ninguna escritura', async () => {
    const store = create();
    const daniel = store.users()[0];
    api.adminRoles.mockReturnValueOnce(of({ items: [role(), role({ id: 'r2', name: 'Alternativo' })] }));
    await store.cargarRolesDe('o1');
    await store.cargarRolesDe('o2');
    store.setUserCurrentRole(daniel, 'r2');
    store.setUserDestination(daniel, 'o2');
    expect(store.targetOrganizationId(daniel)).toBe('o1');
    expect(store.userCurrentRoleIds(daniel)).toEqual(['r2']);
    store.descartar();

    store.setUserDestination(daniel, 'o2');
    store.setUserDestinationRole(daniel, 'rd');
    expect(store.userDestinationRoleId(daniel)).toBe('rd');
    expect(store.userCurrentRoleIds(daniel)).toEqual(['r1']);
    store.cancelarTrasladoUsuario(daniel);
    expect(store.targetOrganizationId(daniel)).toBe('o1');
    expect(store.userCurrentRoleIds(daniel)).toEqual(['r1']);
    expect(store.dirty()).toBe(false);
    await TestBed.inject(AdminCommands).guardarBorrador();
    expect(api.moveAdminUserOrganization).not.toHaveBeenCalled();
    expect(api.assignAdminUserRoles).not.toHaveBeenCalled();
    expect(api.addAdminOrganizationMember).not.toHaveBeenCalled();
  });

  it('no prepara traslados con rol sin permiso de mover usuarios', async () => {
    const store = create((permiso) => permiso !== P.administracion.usuarios.organizacion.editar);
    const daniel = store.users()[0];
    await store.cargarRolesDe('o2');
    store.setUserDestination(daniel, 'o2');
    store.setUserDestinationRole(daniel, 'rd');
    expect(store.targetOrganizationId(daniel)).toBe('o1');
    expect(store.count()).toBe(0);
    expect(api.moveAdminUserOrganization).not.toHaveBeenCalled();
  });

  it('los permisos efectivos salen de los roles elegidos y no de excepciones', () => {
    const store = create();
    const daniel = store.users()[0];
    expect(store.effectivePermissions(daniel)).toEqual(['movimientos.ver']);
    store.roles.set([role(), role({ id: 'r2', name: 'Beta', permissions: ['cuentas.ver'] })]);

    store.setUserRole(daniel, 'r2');

    expect(store.count()).toBe(1);
    expect(store.effectivePermissions(daniel)).toEqual(['cuentas.ver']);
  });

  it('elegir un rol reemplaza al anterior en vez de sumarse', () => {
    const store = create();
    const daniel = store.users()[0];

    store.setUserRole(daniel, 'r2');
    store.setUserRole(daniel, 'r3');

    expect(store.userRoleIds(daniel)).toEqual(['r3']);
  });

  it('guardar un rol manda solo permisos del catálogo', async () => {
    create();
    TestBed.inject(AdminPermissionsStore).catalog.set([
      { code: 'movimientos.ver', resource: 'movimientos', action: 1, level: 1, description: 'Entrar' },
    ]);
    api.saveAdminRole.mockReturnValue(of(role({ id: 'r9' })));

    await TestBed.inject(AdminCommands).guardarRol(null, {
      organizationId: 'o1',
      name: 'Nuevo',
      description: '',
      capabilities: [],
      permissions: ['movimientos.ver', 'vocabulario.viejo'],
    });

    expect(api.saveAdminRole).toHaveBeenCalledWith(null, expect.objectContaining({ permissions: ['movimientos.ver'] }));
  });

  it('describe cada cambio con el nombre de quien afecta', () => {
    const store = create();
    const daniel = store.users()[0];
    store.setUserActive(daniel, false);

    expect(store.describe(store.changes()[0])).toContain('Daniel Ríos');
  });
});
