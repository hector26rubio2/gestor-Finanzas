import { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AdministrationApi } from '@core/api';
import { P, RemoteBootstrap } from '@core/session';
import { CAPABILITIES } from '@core/state';
import { pruebaRender } from '@testing/prueba-render';
import { AdminComponent } from './admin';
import { AdminStore } from './admin.store';

function montar() {
  const providers: Provider[] = [
    provideRouter([]) as unknown as Provider,
    { provide: AdministrationApi, useValue: {} },
    { provide: RemoteBootstrap, useValue: { pollSession: () => Promise.resolve() } },
    { provide: CAPABILITIES, useValue: { allows: (permiso: string) => permiso === P.administracion.ver } },
  ];
  const resultado = pruebaRender(AdminComponent, { providers });
  resultado.cambios();
  return resultado;
}

describe('Administración: bloque de organizaciones y miembros', () => {
  it('aparece solo en el resumen', () => {
    const { fixture, cambios } = montar();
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

  it('el título propio se oculta visualmente en móvil', () => {
    const { fixture } = montar();
    const titulo = (fixture.nativeElement as HTMLElement).querySelector('h1')!;
    expect(titulo.className).toContain('max-[599px]:sr-only');
  });

  it('la tira de pestañas es de una sola línea con scroll y sigue visible aunque el menú lateral se colapse', () => {
    const { fixture } = montar();
    const nav = (fixture.nativeElement as HTMLElement).querySelector('[data-page=admin] > nav')!;
    expect(nav.className).toContain('overflow-x-auto');
    expect(nav.className).not.toContain('hidden');
    expect(nav.className).not.toContain('flex-wrap');
    expect(nav.className).not.toContain('border');
  });
});
