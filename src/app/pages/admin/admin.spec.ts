import { of } from 'rxjs';
import { Provider } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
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
    P.administracion.organizacion.gestionar,
    P.administracion.ver,
    P.administracion.usuarios.listar,
    P.administracion.banderas.listar,
  ],
  tamano: 'compacto' | 'expandido' = 'expandido',
  tab?: string,
) {
  const providers: Provider[] = [
    provideRouter([]) as unknown as Provider,
    pantallaDe(tamano),
    ...(tab ? [{ provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({ tab })) } }] : []),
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

    expect(raiz.querySelector('[data-slot=admin-summary-indicadores]')).not.toBeNull();

    store.tab.set('users');
    cambios();
    expect(raiz.querySelector('[data-slot=admin-summary-indicadores]')).toBeNull();

    store.tab.set('flags');
    cambios();
    expect(raiz.querySelector('[data-slot=admin-summary-indicadores]')).toBeNull();
  });

  it('vuelve al resumen si una sección no está autorizada', async () => {
    const { fixture, cambios } = await montar([P.administracion.ver]);
    const store = fixture.debugElement.injector.get(AdminStore);
    store.tab.set('audit');
    cambios();
    expect(store.tab()).toBe('summary');
    expect((fixture.nativeElement as HTMLElement).querySelector('app-admin-audit-tab')).toBeNull();
  });

  it('móvil conserva su navegación y no duplica la cabecera de Escritorio', async () => {
    const { fixture } = await montar(undefined, 'compacto');
    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('[data-slot=admin-movil] [data-slot=secciones-de-admin]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot=cabecera-admin-ultra]')).toBeNull();
  });

  it('las secciones quedan sobre el contenido y se acomodan sin desplazar en Escritorio', async () => {
    const { fixture } = await montar();
    const raiz = fixture.nativeElement as HTMLElement;
    const nav = raiz.querySelector('[data-slot=navegacion-de-admin] > nav')!;
    expect(nav.querySelector('ul')?.className).toContain('pointer-fine:flex-wrap');
    expect(nav.className).not.toContain('hidden');
    expect(nav.querySelector('[data-seccion=summary]')?.getAttribute('aria-current')).toBe('page');
    const contenido = raiz.querySelector('[data-slot=zona-de-seccion]')!;
    expect(nav.compareDocumentPosition(contenido) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('reutiliza las secciones con solo la administración de organización', async () => {
    const { fixture } = await montar([P.administracion.organizacion.gestionar]);
    const nav = (fixture.nativeElement as HTMLElement).querySelector('[data-slot=riel-de-admin]')!;
    expect([...nav.querySelectorAll('[data-seccion]')].map((base) => base.getAttribute('data-seccion'))).toEqual([
      'summary',
      'users',
      'invitations',
      'roles',
      'flags',
      'audit',
      'errors',
    ]);
    expect(nav.textContent).not.toContain('Delegación');
  });

  it.each([
    [P.administracion.roles.delegar.invitaciones, 'invitations'],
    [P.administracion.roles.delegar.banderas, 'flags'],
    [P.administracion.roles.delegar.auditoria, 'audit'],
  ])('muestra solo la sección delegada %s, rechazando enlaces ajenos', async (permiso, seccion) => {
    const { fixture, cambios } = await montar([permiso], 'expandido', 'roles');
    const store = fixture.debugElement.injector.get(AdminStore);
    const nav = (fixture.nativeElement as HTMLElement).querySelector('[data-slot=riel-de-admin]')!;
    expect([...nav.querySelectorAll('[data-seccion]')].map((base) => base.getAttribute('data-seccion'))).toEqual([
      seccion,
    ]);
    expect(store.tab()).toBe(seccion);
    store.tab.set('users');
    cambios();
    expect(store.tab()).toBe(seccion);
    expect((fixture.nativeElement as HTMLElement).querySelector('app-admin-usuarios-ultra')).toBeNull();
  });

  it('rechaza el enlace directo a Organizaciones para un administrador de organización', async () => {
    const { fixture } = await montar(
      [P.administracion.organizacion.gestionar, P.administracion.organizaciones.listar],
      'expandido',
      'organizations',
    );
    expect(fixture.debugElement.injector.get(AdminStore).tab()).toBe('summary');
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-seccion=organizations]')).toBeNull();
  });

  it('conserva Organizaciones para superadministración', async () => {
    const { fixture } = await montar(['superadmin', P.administracion.ver, P.administracion.organizaciones.listar]);
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-seccion=organizations]')).not.toBeNull();
  });

  it('solo una sección queda activa al cambiar de vista', async () => {
    const { fixture, cambios } = await montar();
    const nav = (fixture.nativeElement as HTMLElement).querySelector('[data-slot=riel-de-admin]')!;
    nav.querySelector<HTMLButtonElement>('[data-seccion=users]')!.click();
    cambios();
    expect(nav.querySelectorAll('[aria-current=page]')).toHaveLength(1);
    expect(nav.querySelector('[aria-current=page]')?.getAttribute('data-seccion')).toBe('users');
  });
});
