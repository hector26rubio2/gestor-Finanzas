import { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AdministrationApi } from '@core/api';
import { P } from '@core/modelo';
import { RemoteBootstrap } from '@core/session';
import { CAPABILITIES } from '@core/state';
import { pruebaRender } from '@testing/prueba-render';
import { AdminComponent } from './admin';
import { AdminStore } from './admin.store';
import { pantallaDe } from '@testing/pantalla-de-prueba';

async function montar(
  permitidos: readonly string[] = [
    P.administracion.ver,
    P.administracion.usuarios.listar,
    P.administracion.banderas.listar,
  ],
) {
  const providers: Provider[] = [
    provideRouter([]) as unknown as Provider,
    pantallaDe('expandido'),
    { provide: AdministrationApi, useValue: {} },
    { provide: RemoteBootstrap, useValue: { pollSession: () => Promise.resolve() } },
    { provide: CAPABILITIES, useValue: { allows: (permiso: string) => permitidos.includes(permiso) } },
  ];
  const resultado = pruebaRender(AdminComponent, { providers });
  resultado.cambios();
  await resultado.estable();
  resultado.cambios();
  return resultado;
}

describe('Administración: bloque de organizaciones y miembros', () => {
  it('aparece solo en el resumen', async () => {
    const { fixture, cambios } = await montar();
    const raiz = fixture.nativeElement as HTMLElement;
    const store = fixture.debugElement.injector.get(AdminStore);

    expect(raiz.querySelector('app-admin-overview')).not.toBeNull();

    store.tab.set('users');
    cambios();
    expect(raiz.querySelector('app-admin-overview')).toBeNull();

    store.tab.set('flags');
    cambios();
    expect(raiz.querySelector('app-admin-overview')).toBeNull();
  });

  it('vuelve al resumen si una sección no está autorizada', async () => {
    const { fixture, cambios } = await montar([P.administracion.ver]);
    const store = fixture.debugElement.injector.get(AdminStore);
    store.tab.set('audit');
    cambios();
    expect(store.tab()).toBe('summary');
    expect((fixture.nativeElement as HTMLElement).querySelector('app-admin-audit-tab')).toBeNull();
  });

  it('el título propio se oculta visualmente en móvil', async () => {
    const { fixture } = await montar();
    const titulo = (fixture.nativeElement as HTMLElement).querySelector('h1')!;
    expect(titulo.className).toContain('max-[599.98px]:sr-only');
  });

  it('la tira de pestañas es de una sola línea con scroll y sigue visible aunque el menú lateral se colapse', async () => {
    const { fixture } = await montar();
    const nav = (fixture.nativeElement as HTMLElement).querySelector('[data-page=admin] > nav')!;
    expect(nav.className).toContain('overflow-x-auto');
    expect(nav.className).not.toContain('hidden');
    expect(nav.className).not.toContain('flex-wrap');
    expect(nav.className).not.toContain('border');
  });

  it('la tira de pestañas va bajo el título y antes del bloque del resumen', async () => {
    const { fixture } = await montar();
    const pagina = (fixture.nativeElement as HTMLElement).querySelector('[data-page=admin]')!;
    const hijos = [...pagina.children].map((hijo) => hijo.tagName.toLowerCase());
    expect(hijos.indexOf('nav')).toBe(hijos.indexOf('header') + 1);
    expect(hijos.indexOf('nav')).toBeLessThan(hijos.indexOf('div'));
  });

  it('la tira de pestañas usa la directiva que revela la pestaña activa', async () => {
    const { fixture } = await montar();
    const nav = (fixture.nativeElement as HTMLElement).querySelector('[data-page=admin] > nav')!;
    expect(nav.hasAttribute('fintiradepestanas')).toBe(true);
    expect(nav.querySelector('[data-active=true]')).not.toBeNull();
  });
});
