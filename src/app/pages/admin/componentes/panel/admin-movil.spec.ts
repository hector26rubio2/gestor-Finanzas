import { Component, Provider, Type } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import {
  AdministrationApi,
  ApiAdminOrganization,
  ApiAdminRole,
  ApiAdminUser,
  ApiAuditEvent,
  ApiClientError,
} from '@core/api';
import { RemoteBootstrap } from '@core/session';
import { CAPABILITIES } from '@core/state';
import { pruebaRender } from '@testing/prueba-render';
import { ADMIN_STORE_PROVIDERS } from '../../admin.providers';
import { AdminStore } from '../../admin.store';
import { AdminAuditStore } from '../../stores/admin-audit.store';
import { AdminErrorsStore } from '../../stores/admin-errors.store';
import { AdminFlagsStore } from '../../stores/admin-flags.store';
import { AuditTabComponent } from '../audit/audit-tab';
import { ErrorsTabComponent } from '../errors/errors-tab';
import { FlagsTabComponent } from '../flags/flags-tab';
import { OrganizationsTabComponent } from '../organizations/organizations-tab';
import { RolesTabComponent } from '../roles/roles-tab';
import { FilaDeMiembroComponent } from '../fila-de-miembro/fila-de-miembro';
import { AdminPanelComponent } from './admin-panel';
import { AdminListaMovilComponent } from './admin-lista-movil';

@Component({ imports: [AdminPanelComponent], template: '<app-admin-panel title="Panel" />' })
class PanelAnfitrion {}

const usuario: ApiAdminUser = {
  id: 'u1',
  displayName: 'Persona uno',
  email: 'uno@finanzas.local',
  isActive: true,
  lastSeenAt: null,
  roles: ['Colaborador'],
  capabilities: [],
  memberships: [],
};

const organizacion: ApiAdminOrganization = {
  id: 'o1',
  name: 'Espacio uno',
  slug: 'espacio-uno',
  baseCurrency: 'COP',
  isActive: true,
  isDefault: false,
  memberCount: 0,
  createdAt: '2026-01-01T00:00:00Z',
};

const rol: ApiAdminRole = {
  id: 'r1',
  name: 'Colaborador',
  description: null,
  organizationId: 'o1',
  organizationName: 'Espacio uno',
  capabilities: [],
  permissions: ['movimientos.listar'],
  isSystem: false,
  isActive: true,
};

const evento: ApiAuditEvent = {
  id: 'a1',
  userId: 'u1',
  action: 'user.update',
  entityType: 'User',
  entityId: 'u1',
  traceId: 'trace-1234567890',
  changesJson: null,
  createdAt: '2026-08-01T10:00:00Z',
};

const falla: ApiClientError = {
  id: 'e1',
  fingerprint: 'e1',
  message: 'Falla uno',
  source: 'web',
  status: 'new',
  occurrences: 2,
  affectedUsers: 1,
  version: '1.0',
  lastSeenAt: '2026-08-01T10:00:00Z',
  traceId: 'trace-1234567890',
};

function montar<T>(componente: Type<T>) {
  const providers: Provider[] = [
    provideRouter([]) as unknown as Provider,
    ...ADMIN_STORE_PROVIDERS,
    { provide: AdministrationApi, useValue: {} },
    { provide: RemoteBootstrap, useValue: { pollSession: () => Promise.resolve() } },
    { provide: CAPABILITIES, useValue: { allows: () => true } },
  ];
  const resultado = pruebaRender(componente, { providers });
  const inyector = resultado.fixture.debugElement.injector;
  inyector.get(AdminStore).users.set([usuario]);
  inyector.get(AdminStore).organizations.set([organizacion]);
  inyector.get(AdminStore).roles.set([rol]);
  inyector.get(AdminAuditStore).events.set([evento]);
  inyector.get(AdminErrorsStore).items.set([falla]);
  inyector.get(AdminFlagsStore).flags.set([
    {
      key: 'admin.permissionCatalog',
      organizationId: null,
      userId: null,
      isEnabled: true,
      updatedAt: '2026-08-01T10:00:00Z',
    },
  ]);
  resultado.cambios();
  return resultado;
}

const raiz = (r: { fixture: { nativeElement: unknown } }) => r.fixture.nativeElement as HTMLElement;
const lista = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-slot=lista-movil]');
const filaMovil = (el: HTMLElement) => lista(el)!.querySelector<HTMLButtonElement>('li button')!;

@Component({
  imports: [FilaDeMiembroComponent],
  template: '<app-fila-de-miembro [usuario]="miembro" [movil]="true" (elegido)="seleccion = $event" />',
})
class MiembroMovil {
  miembro = usuario;
  seleccion = '';
}

describe('Crear rol en cabecera y pie movil', () => {
  it('mantiene disabled nativo en ambos controles hasta establecer la organizacion', () => {
    const r = montar(RolesTabComponent);
    const store = r.fixture.debugElement.injector.get(AdminStore);
    const botones = () =>
      Array.from(
        raiz(r).querySelectorAll<HTMLButtonElement>('[data-tour="admin-roles-crear"], [data-slot="crear-rol"]'),
      );
    expect(botones()).toHaveLength(2);
    store.organizations.set([]);
    r.cambios();
    expect(botones().every((b) => b.disabled && b.tabIndex === -1)).toBe(true);
    botones().forEach((b) => b.click());
    expect(r.component.f.creating()).toBe(false);
    store.organizations.set([organizacion]);
    r.cambios();
    expect(botones().every((b) => !b.disabled)).toBe(true);
    botones()[1].click();
    r.cambios();
    expect(r.component.f.creating()).toBe(true);
  });
});

describe('Usuarios en móvil', () => {
  it('usa una fila táctil sin tabla ni acciones anidadas', () => {
    const el = raiz(montar(MiembroMovil));
    expect(el.querySelector('table')).toBeNull();
    expect(el.querySelectorAll('button')).toHaveLength(1);
    expect(el.querySelector('button')!.className).toContain('min-h-[4.5rem]');
  });
  it('envía el identificador del usuario al tocar su fila', () => {
    const r = montar(MiembroMovil);
    raiz(r).querySelector('button')!.click();
    expect(r.fixture.componentInstance.seleccion).toBe(usuario.id);
  });
});

const casos: ReadonlyArray<readonly [string, Type<unknown>, string]> = [
  ['roles', RolesTabComponent, 'editing'],
  ['organizaciones', OrganizationsTabComponent, 'managingId'],
  ['auditoría', AuditTabComponent, 'selected'],
  ['errores', ErrorsTabComponent, 'selected'],
];

describe('Administración móvil: lista plana en vez de tabla', () => {
  for (const [nombre, componente, senal] of casos) {
    it(`${nombre}: lista móvil min-[600px]:hidden y tabla max-[599.98px]:hidden`, () => {
      const el = raiz(montar(componente));
      expect(lista(el)).not.toBeNull();
      expect(lista(el)!.closest('.min-\\[600px\\]\\:hidden')).not.toBeNull();
      const tabla = el.querySelector('fin-table')!;
      expect(tabla.closest('.max-\\[599\\.98px\\]\\:hidden, .max-\\[599\\.98px\\]\\:hidden\\!')).not.toBeNull();
    });

    it(`${nombre}: la fila móvil mide al menos 44px y no tiene botón Gestionar ni Ver más`, () => {
      const el = raiz(montar(componente));
      expect(filaMovil(el).className).toContain('min-h-14');
      const textos = [...lista(el)!.querySelectorAll('button')].map((b) => b.textContent ?? '');
      expect(textos.some((t) => /gestionar|ver más/i.test(t))).toBe(false);
    });

    it(`${nombre}: tocar la fila abre la hoja`, () => {
      const r = montar(componente);
      const raizDeEstado = r.fixture.componentInstance as unknown as { f?: Record<string, () => unknown> } & Record<
        string,
        () => unknown
      >;
      const instancia = raizDeEstado.f ?? raizDeEstado;
      expect(instancia[senal]()).toBeFalsy();
      filaMovil(raiz(r)).click();
      r.cambios();
      expect(instancia[senal]()).toBeTruthy();
    });
  }
});

describe('Administración móvil: filtros en hoja', () => {
  const conFiltros: ReadonlyArray<readonly [string, Type<unknown>]> = [
    ['auditoría', AuditTabComponent],
    ['errores', ErrorsTabComponent],
    ['banderas', FlagsTabComponent],
  ];
  for (const [nombre, componente] of conFiltros) {
    it(`${nombre}: botón Filtros solo en móvil que abre la hoja`, () => {
      const r = montar(componente);
      const boton = raiz(r).querySelector<HTMLButtonElement>('[data-slot=abrir-filtros]');
      expect(boton).not.toBeNull();
      expect(boton!.closest('.min-\\[600px\\]\\:hidden')).not.toBeNull();
      expect(boton!.className).toContain('min-h-11');
      boton!.click();
      r.cambios();
      expect(document.body.querySelector('[data-slot=hoja-contenido]')).not.toBeNull();
    });
  }

  it('banderas: lista móvil min-[600px]:hidden con la tabla max-[599.98px]:hidden', () => {
    const el = raiz(montar(FlagsTabComponent));
    expect(lista(el)!.closest('.min-\\[600px\\]\\:hidden')).not.toBeNull();
    expect(el.querySelector('table')!.closest('.max-\\[599\\.98px\\]\\:hidden')).not.toBeNull();
  });

  it('auditoría: el contador de filtros activos aparece en el botón', () => {
    const r = montar(AuditTabComponent);
    r.fixture.componentInstance.f.action.set('user.update');
    r.cambios();
    const boton = raiz(r).querySelector('[data-slot=abrir-filtros]')!;
    expect(boton.querySelector('[data-slot=contador-filtros]')?.textContent?.trim()).toBe('1');
  });
});

describe('Administración móvil: panel sin caja', () => {
  it('el panel pierde sombra, fondo y radio en móvil', () => {
    const r = pruebaRender(PanelAnfitrion);
    r.cambios();
    const clases = (r.fixture.nativeElement as HTMLElement).querySelector('app-admin-panel')!.className;
    expect(clases).toContain('max-[599.98px]:shadow-none');
    expect(clases).toContain('max-[599.98px]:bg-transparent');
    expect(clases).toContain('max-[599.98px]:rounded-none');
  });
});

@Component({
  imports: [AdminListaMovilComponent],
  template: `<app-admin-lista-movil [filas]="filas" [cargando]="true" etiqueta="Usuarios" />`,
})
class ListaCargandoConDatos {
  readonly filas = [{ id: 'u1', titulo: 'Ana Torres' }];
}

describe('Administración móvil: carga', () => {
  it('si ya hay filas no las tapa con el esqueleto aunque siga cargando', () => {
    const r = pruebaRender(ListaCargandoConDatos);
    r.cambios();
    const raiz = r.fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('[data-slot="lista-movil-esqueleto"]')).toBeNull();
    expect(raiz.textContent).toContain('Ana Torres');
  });
});
