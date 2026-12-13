import { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AdministrationApi, ApiAdminOrganization, ApiAdminUser } from '@core/api';
import { RemoteBootstrap } from '@core/session';
import { CAPABILITIES } from '@core/state';
import { pruebaRender } from '@testing/prueba-render';
import { ADMIN_STORE_PROVIDERS } from '../admin.providers';
import { AdminStore } from '../admin.store';
import { OrganizationsTabComponent } from '../tabs/organizations/organizations-tab';
import { UsersTabComponent } from '../tabs/users/users-tab';
import { AdminGridComponent } from './admin-grid';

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
  [...raiz.querySelectorAll<HTMLButtonElement>('button')].find((boton) => /gestionar/i.test(boton.textContent ?? ''));

describe('Administración: botón Gestionar', () => {
  it('tiene el mismo estilo y objetivo táctil de 44 px en usuarios y organizaciones', () => {
    const usuarios = gestionar(montar(UsersTabComponent).fixture.nativeElement as HTMLElement);
    const organizaciones = gestionar(montar(OrganizationsTabComponent).fixture.nativeElement as HTMLElement);

    expect(usuarios).toBeDefined();
    expect(organizaciones).toBeDefined();
    expect(usuarios!.className).toContain('max-[599.98px]:min-h-11');
    expect(usuarios!.className).toBe(organizaciones!.className);
  });

  it('el borrado de una organización también mide 44 px en móvil', () => {
    const { fixture, cambios } = montar(OrganizationsTabComponent);
    fixture.componentInstance.showArchived.set(true);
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
