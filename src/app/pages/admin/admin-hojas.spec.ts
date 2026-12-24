import { Provider, Type, signal } from '@angular/core';
import { ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, describe, expect, it } from 'vitest';
import {
  AdministrationApi,
  ApiAdminOrganization,
  ApiAdminRole,
  ApiAdminUser,
  ApiAuditEvent,
  ApiClientError,
  ApiOrganizationMember,
  ApiPermissionDescriptor,
} from '@core/api';
import { RemoteBootstrap } from '@core/session';
import { CAPABILITIES } from '@core/state';
import { pruebaRender } from '@testing/prueba-render';
import { Pantalla } from '@ui/pantalla';
import { ADMIN_STORE_PROVIDERS } from './admin.providers';
import { AdminStore } from './admin.store';
import { AdminErrorsStore } from './stores/admin-errors.store';
import { AdminPermissionsStore } from './stores/admin-permissions.store';
import { PermissionPickerComponent } from './componentes/permission-picker/permission-picker';
import { AuditTabComponent } from './componentes/audit/audit-tab';
import { ErrorsTabComponent } from './componentes/errors/errors-tab';
import { OrganizationSheetComponent } from './componentes/organizations/organization-sheet';
import { RoleSheetComponent } from './componentes/roles/role-sheet';
import { UserSheetComponent } from './componentes/users/user-sheet';

const permiso = (code: string, description: string, action = 1): ApiPermissionDescriptor => ({
  code,
  resource: code.split('.')[0],
  action,
  level: 1,
  description,
});

const CATALOGO = [
  permiso('dashboard.ver', 'Dashboard: aparece en el menú y recibe las cifras del período'),
  permiso('dashboard.compartidos.ver', 'Ver los tableros que otras personas comparten conmigo'),
  permiso('cuentas.ver', 'Ver cuentas'),
];

const rol = (id: string, parcial: Partial<ApiAdminRole> = {}): ApiAdminRole => ({
  id,
  name: `Rol ${id}`,
  description: 'Descripción larguísima de un rol que antes se salía por la derecha del dashboard, movimientos',
  organizationId: 'o1',
  organizationName: 'Org uno',
  capabilities: [],
  permissions: ['dashboard.ver', 'cuentas.ver'],
  isSystem: false,
  isActive: true,
  ...parcial,
});

const organizacion = (id: string, parcial: Partial<ApiAdminOrganization> = {}): ApiAdminOrganization => ({
  id,
  name: `Org ${id}`,
  slug: `org-${id}`,
  baseCurrency: 'COP',
  isActive: true,
  isDefault: false,
  memberCount: 0,
  createdAt: '2026-01-01T00:00:00Z',
  ...parcial,
});

const usuario: ApiAdminUser = {
  id: 'u1',
  displayName: 'Persona uno',
  email: '59fc27191a0f4a6c8b1c2d3e4f5a6b7c@example.test',
  isActive: true,
  lastSeenAt: null,
  roles: ['Rol r1'],
  capabilities: [],
  memberships: [
    {
      id: 'm1',
      organizationId: 'o1',
      organizationName: 'Org uno',
      status: 'Active',
      effectiveCapabilities: [],
      effectivePermissions: ['dashboard.ver', 'dashboard.compartidos.ver', 'cuentas.ver'],
      roles: [rol('r1')],
    },
  ],
};

const miembro = (n: number, status = 'Active'): ApiOrganizationMember => ({
  membershipId: `m${n}`,
  userId: n === 1 ? 'u1' : `x${n}`,
  displayName: `Miembro ${String(n).padStart(2, '0')}`,
  email: `miembro${n}@example.test`,
  status,
  roles: ['Rol r1'],
  createdAt: `2026-01-${String(n).padStart(2, '0')}T00:00:00Z`,
});

function montar<T>(
  componente: Type<T>,
  preparar: (store: AdminStore, permisos: AdminPermissionsStore) => void = () => {},
  adicionales: Provider[] = [],
) {
  const miembros = Array.from({ length: 23 }, (_, i) => miembro(i + 1, i === 1 ? 'Suspended' : 'Active'));
  const api = {
    adminRoles: () => of({ items: [rol('r1'), rol('r2', { name: 'Otro' })], page: 1, size: 100, total: 2 }),
    adminOrganizationFlags: () => of([]),
    adminOrganizationMembers: () => of(miembros),
  };
  const providers: Provider[] = [
    provideRouter([]) as unknown as Provider,
    ...ADMIN_STORE_PROVIDERS,
    { provide: AdministrationApi, useValue: api },
    { provide: RemoteBootstrap, useValue: { pollSession: () => Promise.resolve() } },
    { provide: CAPABILITIES, useValue: { allows: () => true } },
    ...adicionales,
  ];
  const resultado = pruebaRender(componente, { providers });
  const inyector = resultado.fixture.debugElement.injector;
  const store = inyector.get(AdminStore);
  const permisos = inyector.get(AdminPermissionsStore);
  store.organizations.set([organizacion('o1'), organizacion('o2')]);
  store.users.set([usuario]);
  permisos.catalog.set(CATALOGO);
  preparar(store, permisos);
  return resultado;
}

async function abrir<T>(r: { fixture: ComponentFixture<T>; cambios(): ComponentFixture<T>; estable(): Promise<void> }) {
  r.cambios();
  await r.estable();
  r.cambios();
  await r.estable();
  r.cambios();
}

const cuerpo = () => document.body.querySelector<HTMLElement>('.cdk-overlay-container')!;
const textos = (nodos: Iterable<Element>) => [...nodos].map((n) => (n.textContent ?? '').trim());

afterEach(() => {
  document.body.querySelectorAll('.cdk-overlay-container *').forEach((nodo) => nodo.remove());
});

describe('hoja de usuario', () => {
  async function conUsuario() {
    const r = montar(UserSheetComponent);
    r.fixture.componentRef.setInput('user', usuario);
    await abrir(r);
    return r;
  }

  it('los roles son un grupo de radio con aria-checked y filas de al menos 44px', async () => {
    await conUsuario();
    const grupo = cuerpo().querySelector('[role=radiogroup]')!;
    const opciones = [...grupo.querySelectorAll<HTMLElement>('[role=radio]')];
    expect(opciones.length).toBe(2);
    expect(opciones.map((o) => o.getAttribute('aria-checked'))).toEqual(['true', 'false']);
    expect(opciones[0].className).toContain('min-h-11');
    expect(opciones[0].className).toContain('bg-[var(--accent-soft)]');
    expect(opciones[0].querySelector('small')!.className).toContain('line-clamp-2');
  });

  it('elegir otro rol lo marca como elegido', async () => {
    const r = await conUsuario();
    cuerpo().querySelectorAll<HTMLElement>('[role=radio]')[1].click();
    r.cambios();
    await abrir(r);
    expect([...cuerpo().querySelectorAll('[role=radio]')].map((o) => o.getAttribute('aria-checked'))).toEqual([
      'false',
      'true',
    ]);
  });

  it('los permisos efectivos van agrupados por sección, con texto completo y sin chips redondeados', async () => {
    await conUsuario();
    const zona = cuerpo().querySelector<HTMLElement>('[data-slot=permisos-efectivos]')!;
    const secciones = zona.querySelectorAll('[data-slot=permiso-seccion]');
    expect(secciones.length).toBe(2);
    expect(zona.innerHTML).not.toContain('rounded-full');
    expect(zona.textContent).toContain('Dashboard: aparece en el menú y recibe las cifras del período');
    expect(zona.querySelector('ul')!.className).toContain('divide-y');
    expect(zona.querySelector('li')!.className).not.toContain('line-clamp');
  });

  it('las secciones son planas: ninguna lleva borde propio ni caja anidada', async () => {
    await conUsuario();
    const secciones = [...cuerpo().querySelectorAll<HTMLElement>('[data-slot=seccion]')];
    expect(secciones.length).toBeGreaterThanOrEqual(3);
    for (const seccion of secciones) {
      expect(seccion.className).not.toMatch(/(^|\s)border(\s|$)/);
      expect(seccion.className).not.toContain('rounded');
      expect(seccion.querySelector('.rounded-lg.border')).toBeNull();
    }
  });

  it('el subtítulo con el correo largo envuelve en cualquier punto', async () => {
    await conUsuario();
    const subtitulo = cuerpo().querySelector<HTMLElement>('[data-slot=subtitulo]')!;
    expect(subtitulo.textContent).toContain('59fc27191a0f4a6c8b1c2d3e4f5a6b7c@example.test');
    expect(subtitulo.className).toContain('[overflow-wrap:anywhere]');
  });

  it('el acceso a la plataforma es una fila de al menos 44px con el interruptor a la derecha', async () => {
    await conUsuario();
    const fila = cuerpo().querySelector<HTMLElement>('[data-slot=fila-interruptor]')!;
    expect(fila.className).toContain('min-h-11');
    expect(fila.className).toContain('justify-between');
    expect(fila.lastElementChild!.tagName.toLowerCase()).toBe('hlm-switch');
  });
});

describe('hoja de rol', () => {
  it('los permisos son filas con casilla de al menos 44px, sin chips', async () => {
    const r = montar(RoleSheetComponent);
    r.fixture.componentRef.setInput('role', rol('r1'));
    await abrir(r);
    const plegar = cuerpo().querySelector<HTMLButtonElement>('[data-slot=plegar-permisos]')!;
    expect(plegar.getAttribute('aria-expanded')).toBe('false');
    plegar.click();
    r.fixture.detectChanges();
    await r.fixture.whenStable();
    expect(plegar.getAttribute('aria-expanded')).toBe('true');
    const filas = cuerpo().querySelectorAll<HTMLElement>('[data-slot=fila-permiso]');
    expect(filas.length).toBeGreaterThan(0);
    expect(filas[0].className).toContain('min-h-11');
    expect(filas[0].querySelector('hlm-checkbox')).not.toBeNull();
    expect(cuerpo().querySelector('hlm-combobox-chip')).toBeNull();
  });

  it('el pie tiene botones de al menos 44px', async () => {
    const r = montar(RoleSheetComponent);
    r.fixture.componentRef.setInput('role', rol('r1'));
    await abrir(r);
    const botones = [...cuerpo().querySelectorAll<HTMLButtonElement>('[sheetFooter] button, hlm-sheet-footer button')];
    expect(botones.length).toBe(2);
    for (const boton of botones) expect(boton.className).toContain('min-h-11');
  });
});

describe('selector de permisos', () => {
  it('muestra el texto completo de cada permiso y marca los concedidos', async () => {
    const r = pruebaRender(PermissionPickerComponent, {});
    r.fixture.componentRef.setInput('groups', [{ name: 'dashboard', items: CATALOGO.slice(0, 2) }]);
    r.fixture.componentRef.setInput('checked', (code: string) => code === 'dashboard.ver');
    r.cambios();
    const filas = r.fixture.nativeElement.querySelectorAll('[data-slot=fila-permiso]');
    expect(filas.length).toBe(2);
    expect(filas[0].textContent).toContain('recibe las cifras del período');
    expect(r.fixture.nativeElement.querySelector('[class*="rounded-full"]')).toBeNull();
  });
});

describe('hoja de organización', () => {
  async function conOrganizacion() {
    const r = montar(OrganizationSheetComponent);
    r.fixture.componentRef.setInput('organization', organizacion('o1'));
    await abrir(r);
    return r;
  }

  it('muestra como máximo cinco miembros, el total y el botón para ver todos', async () => {
    await conOrganizacion();
    const filas = cuerpo().querySelectorAll('[data-slot=lista-miembros] [data-slot=fila-miembro]');
    expect(filas.length).toBe(5);
    const boton = cuerpo().querySelector<HTMLButtonElement>('[data-slot=ver-todos]')!;
    expect(boton.textContent).toContain('23');
  });

  it('el buscador filtra los miembros por nombre o correo', async () => {
    const r = await conOrganizacion();
    (r.component as OrganizationSheetComponent).f.memberSearch.set('miembro7@');
    await abrir(r);
    const filas = cuerpo().querySelectorAll('[data-slot=lista-miembros] [data-slot=fila-miembro]');
    expect(filas.length).toBe(1);
    expect(filas[0].textContent).toContain('Miembro 07');
    expect(cuerpo().querySelector('[data-slot=ver-todos]')).toBeNull();
  });

  it('ver todos abre una segunda hoja paginada de a 20', async () => {
    const r = await conOrganizacion();
    cuerpo().querySelector<HTMLButtonElement>('[data-slot=ver-todos]')!.click();
    await abrir(r);
    expect(cuerpo().querySelectorAll('[data-slot=lista-todos-miembros] [data-slot=fila-miembro]').length).toBe(20);
  });

  it('el estado del miembro se muestra traducido y nunca en inglés', async () => {
    await conOrganizacion();
    const chips = textos(cuerpo().querySelectorAll('[data-slot=fila-miembro] [data-slot=chip-estado]'));
    expect(chips).not.toContain('Active');
    expect(chips).toContain('Activo');
  });

  it('los roles dicen cuántos permisos tienen y no un número suelto', async () => {
    await conOrganizacion();
    const filas = textos(cuerpo().querySelectorAll('[data-slot=fila-rol]'));
    expect(filas.length).toBe(2);
    expect(filas[0]).toContain('2 permisos');
  });

  it('las acciones de estado son filas de interruptor y botones outline de 44px', async () => {
    await conOrganizacion();
    const estado = cuerpo().querySelector<HTMLElement>('[data-slot=estado]')!;
    expect(estado.querySelector('[data-slot=fila-interruptor]')).not.toBeNull();
    const botones = [...estado.querySelectorAll<HTMLElement>(':scope > button')];
    expect(botones.length).toBeGreaterThan(0);
    for (const boton of botones) expect(boton.className).toContain('min-h-11');
  });
});

describe('detalles de auditoría y errores', () => {
  const evento: ApiAuditEvent = {
    id: 'a1',
    userId: 'u1',
    action: 'user.update',
    entityType: 'User',
    entityId: 'u1',
    traceId: 'trace-1234567890',
    changesJson: '{"monto":100}',
    createdAt: '2026-08-01T10:00:00Z',
  };

  const falla: ApiClientError = {
    id: 'e1',
    fingerprint: 'e1',
    title: 'Falla con título',
    message: 'TypeError: algo muy largo en una sola línea sin espacios',
    source: 'web',
    status: 'new',
    occurrences: 2,
    affectedUsers: 1,
    version: '1.0',
    lastSeenAt: '2026-08-01T10:00:00Z',
    traceId: 'trace-1234567890',
  };

  it('el detalle de auditoría es un dl en grilla de dos columnas y el payload tiene scroll propio', async () => {
    const r = montar(AuditTabComponent);
    r.component.f.selected.set(evento);
    await abrir(r);
    const dl = cuerpo().querySelector<HTMLElement>('dl')!;
    expect(dl.className).toContain('grid-cols-[');
    expect(dl.className).toContain('w-full');
    expect(dl.querySelectorAll(':scope > dt').length).toBe(dl.querySelectorAll(':scope > dd').length);
    const payload = cuerpo().querySelector<HTMLElement>('[data-slot=payload]')!;
    expect(payload.className).toContain('font-mono');
    expect(payload.className).toContain('overflow-x-auto');
  });

  it.each(['escritorio', 'ultra'] as const)(
    'el boton de fuente en %s contiene su texto visible en el nombre accesible',
    async (dispositivo) => {
      const r = montar(ErrorsTabComponent, undefined, [
        {
          provide: Pantalla,
          useValue: {
            dispositivo: signal(dispositivo),
            tamano: signal({ width: dispositivo === 'escritorio' ? 1440 : 2560, height: 900 }),
            orientacion: signal('horizontal'),
          },
        },
      ]);
      r.fixture.debugElement.injector.get(AdminErrorsStore).items.set([falla]);
      await abrir(r);
      const botones = Array.from(
        (r.fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'),
      );
      const fuente = botones.find((boton) => boton.textContent?.trim() === falla.source);
      expect(fuente).toBeDefined();
      expect(fuente?.getAttribute('aria-label')).toContain(falla.source);
      expect(fuente?.getAttribute('aria-label')).toContain(falla.title);
    },
  );

  it('el detalle de errores es un dl en grilla y el mensaje va en bloque monoespaciado', async () => {
    const r = montar(ErrorsTabComponent);
    r.fixture.debugElement.injector.get(AdminErrorsStore).items.set([falla]);
    r.component.f.selected.set(falla);
    await abrir(r);
    const dl = cuerpo().querySelector<HTMLElement>('dl')!;
    expect(dl.className).toContain('grid-cols-[');
    expect(dl.querySelectorAll(':scope > dt').length).toBe(4);
    const payload = cuerpo().querySelector<HTMLElement>('[data-slot=payload]')!;
    expect(payload.className).toContain('font-mono');
    expect(payload.className).toContain('overflow-x-auto');
  });
});
