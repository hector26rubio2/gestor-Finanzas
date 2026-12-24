import { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AdministrationApi, ApiAdminOrganization, ApiAdminUser } from '@core/api';
import { RemoteBootstrap } from '@core/session';
import { CAPABILITIES } from '@core/state';
import { pruebaRender } from '@testing/prueba-render';
import { ADMIN_STORE_PROVIDERS } from '../../admin.providers';
import { AdminStore } from '../../admin.store';
import { OrganizationsTabComponent } from '../organizations/organizations-tab';
import { TablaDeUsuariosComponent } from '../tabla-de-usuarios/tabla-de-usuarios';
import { AdminGridComponent } from './admin-grid';

const usuario: ApiAdminUser = {
  id: 'u1',
  displayName: 'Persona uno',
  email: 'uno@finanzas.local',
  isActive: true,
  lastSeenAt: null,
  roles: ['Colaborador'],
  capabilities: [],
  memberships: [
    {
      id: 'm1',
      organizationId: 'o1',
      organizationName: 'Espacio o1',
      status: 'Active',
      effectiveCapabilities: [],
      effectivePermissions: [],
      roles: [],
    },
  ],
};

const organizacion = (id: string, activa: boolean): ApiAdminOrganization => ({
  id,
  name: `Espacio ${id}`,
  slug: id,
  baseCurrency: 'COP',
  isActive: activa,
  isDefault: false,
  memberCount: 0,
  createdAt: '2026-01-01T00:00:00Z',
});

function montar<T>(componente: new () => T) {
  const providers: Provider[] = [
    provideRouter([]) as unknown as Provider,
    ...ADMIN_STORE_PROVIDERS,
    { provide: AdministrationApi, useValue: {} },
    { provide: RemoteBootstrap, useValue: { pollSession: () => Promise.resolve() } },
    { provide: CAPABILITIES, useValue: { allows: () => true } },
  ];
  const resultado = pruebaRender(componente, { providers });
  const store = resultado.fixture.debugElement.injector.get(AdminStore);
  store.users.set([usuario]);
  store.organizations.set([organizacion('o1', true), organizacion('o2', false)]);
  resultado.cambios();
  return resultado;
}

const gestionar = (raiz: HTMLElement) =>
  [...raiz.querySelectorAll<HTMLButtonElement>('button')].find((boton) =>
    /gestionar/i.test(boton.getAttribute('aria-label') ?? boton.textContent ?? ''),
  );

describe('Administración: botón Gestionar', () => {
  it('permite seleccionar al usuario con un objetivo táctil de 44 px', () => {
    const tabla = montar(TablaDeUsuariosComponent);
    const usuarios = gestionar(tabla.fixture.nativeElement as HTMLElement);
    expect(usuarios).toBeDefined();
    expect(usuarios!.className).toContain('size-11');
    usuarios!.click();
    tabla.cambios();
    expect(usuarios!.getAttribute('aria-pressed')).toBe('true');
  });

  it('mantiene un objetivo táctil de 44 px en organizaciones', () => {
    const organizaciones = gestionar(montar(OrganizationsTabComponent).fixture.nativeElement as HTMLElement);
    expect(organizaciones).toBeDefined();
    expect(organizaciones!.className).toContain('max-[599.98px]:min-h-11');
  });

  it('el borrado de una organización también mide 44 px en móvil', () => {
    const { fixture, cambios } = montar(OrganizationsTabComponent);
    fixture.componentInstance.f.showArchived.set(true);
    cambios();
    const borrar = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button.text-destructive');
    expect(borrar).not.toBeNull();
    expect(borrar!.className).toContain('max-[599.98px]:size-11');
  });
});

describe('Administración: rejilla en móvil', () => {
  it('muestra las filas como una sola tarjeta separada por líneas, sin borde propio por fila', () => {
    const { fixture } = montar(AdminGridComponent);
    const clases = (fixture.nativeElement as HTMLElement).className;

    expect(clases).toContain('max-[599.98px]:[&_tbody>tr]:rounded-none');
    expect(clases).toContain('max-[599.98px]:[&_tbody>tr]:border-x-0');
    expect(clases).toContain('max-[599.98px]:[&_tbody>tr]:border-t-0');
  });

  it('el selector de filas del pie tiene ancho suficiente', () => {
    const { fixture } = montar(AdminGridComponent);
    expect((fixture.nativeElement as HTMLElement).className).toContain('[&_footer_fin-select]:min-w-28');
  });
});
