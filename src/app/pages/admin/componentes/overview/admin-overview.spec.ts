import { Provider } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { AdministrationApi, ApiAdminUser } from '@core/api';
import { RemoteBootstrap } from '@core/session';
import { CAPABILITIES } from '@core/state';
import { pruebaRender } from '@testing/prueba-render';
import { ADMIN_STORE_PROVIDERS } from '../../admin.providers';
import { AdminStore } from '../../admin.store';
import { AdminOverviewComponent } from './admin-overview';

const usuario = (id: string): ApiAdminUser => ({
  id,
  displayName: `Persona ${id}`,
  email: `${id}@finanzas.local`,
  isActive: true,
  lastSeenAt: null,
  roles: ['Colaborador'],
  capabilities: [],
  memberships: [],
});

function montar() {
  const providers: Provider[] = [
    ...ADMIN_STORE_PROVIDERS,
    { provide: AdministrationApi, useValue: {} },
    { provide: RemoteBootstrap, useValue: { pollSession: () => Promise.resolve() } },
    { provide: CAPABILITIES, useValue: { allows: () => true } },
  ];
  const resultado = pruebaRender(AdminOverviewComponent, { providers });
  const store = resultado.fixture.debugElement.injector.get(AdminStore);
  store.users.set([usuario('a'), usuario('b')]);
  resultado.cambios();
  return resultado;
}

describe('Administración: resumen de miembros', () => {
  it('lista los miembros como filas planas separadas por línea, sin tarjetas anidadas', () => {
    const { fixture } = montar();
    const raiz = fixture.nativeElement as HTMLElement;
    const lista = raiz.querySelector('[data-slot=admin-miembros] ul')!;

    expect(lista.className).toContain('divide-y');
    expect(lista.querySelectorAll('li')).toHaveLength(2);
    expect(lista.querySelectorAll('li [class*="border "]').length).toBe(0);
  });

  it('el atajo de agregar lleva a usuarios con objetivo táctil de 44 px', () => {
    const { fixture, cambios } = montar();
    const store = fixture.debugElement.injector.get(AdminStore);
    const boton = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '[data-slot=admin-miembros] header button',
    )!;

    expect(boton.className).toContain('size-11');
    boton.click();
    cambios();
    expect(store.tab()).toBe('users');
  });
});
