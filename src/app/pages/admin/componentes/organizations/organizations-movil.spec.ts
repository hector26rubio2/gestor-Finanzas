import { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { AdministrationApi, ApiAdminOrganization } from '@core/api';
import { RemoteBootstrap } from '@core/session';
import { CAPABILITIES } from '@core/state';
import { pruebaRender } from '@testing/prueba-render';
import { ADMIN_STORE_PROVIDERS } from '../../admin.providers';
import { AdminStore } from '../../admin.store';
import { OrganizationsTabComponent } from './organizations-tab';

const organizacion = (id: string, parcial: Partial<ApiAdminOrganization> = {}): ApiAdminOrganization => ({
  id,
  name: `Org ${id}`,
  slug: `org-${id}-con-un-slug-bastante-largo-para-no-caber`,
  baseCurrency: 'COP',
  isActive: true,
  isDefault: false,
  memberCount: 2,
  createdAt: '2026-01-01T00:00:00Z',
  ...parcial,
});

function montar() {
  const providers: Provider[] = [
    provideRouter([]) as unknown as Provider,
    ...ADMIN_STORE_PROVIDERS,
    { provide: AdministrationApi, useValue: {} },
    { provide: RemoteBootstrap, useValue: { pollSession: () => Promise.resolve() } },
    { provide: CAPABILITIES, useValue: { allows: () => true } },
  ];
  const resultado = pruebaRender(OrganizationsTabComponent, { providers });
  const store = resultado.fixture.debugElement.injector.get(AdminStore);
  store.organizations.set([organizacion('a', { isDefault: true }), organizacion('b')]);
  resultado.cambios();
  return resultado;
}

const raiz = (r: { fixture: { nativeElement: unknown } }) => r.fixture.nativeElement as HTMLElement;

describe('Administración: organizaciones en móvil', () => {
  afterEach(() => {
    document.body.querySelectorAll('.cdk-overlay-container *').forEach((nodo) => nodo.remove());
  });

  it('crear organización es un botón primario a ancho completo en el bloque móvil', () => {
    const el = raiz(montar());
    const pie = el.querySelector<HTMLElement>('app-admin-pie-movil')!;
    expect(pie.className).toContain('min-[600px]:hidden');
    const crear = pie.querySelector<HTMLButtonElement>('[data-slot=crear-organizacion]')!;
    expect(crear).not.toBeNull();
    expect(pie.querySelector('.fixed')!.className).toContain('[&>*]:min-h-11');
  });

  it('mostrar archivadas no está en el encabezado móvil sino dentro de la hoja de filtros', async () => {
    const r = montar();
    const bloque = raiz(r).querySelector<HTMLElement>('[data-slot=acciones-movil]')!;
    expect(bloque.querySelector('hlm-switch')).toBeNull();

    bloque.querySelector<HTMLButtonElement>('[data-slot=abrir-filtros]')!.click();
    r.cambios();
    await r.estable();
    r.cambios();

    const hoja = document.body.querySelector<HTMLElement>('[data-slot=hoja-contenido]')!;
    const fila = hoja.querySelector<HTMLElement>('[data-slot=fila-archivadas]')!;
    expect(fila.querySelector('hlm-switch')).not.toBeNull();
    expect(fila.className).toContain('min-h-11');
    expect(hoja.querySelector('[data-slot=consolidar]')).not.toBeNull();
  });

  it('el contador de filtros cuenta las archivadas activas', () => {
    const r = montar();
    r.component.f.showArchived.set(true);
    r.cambios();
    const contador = raiz(r).querySelector('[data-slot=acciones-movil] [data-slot=contador-filtros]');
    expect(contador?.textContent?.trim()).toBe('1');
  });

  it('en escritorio los controles van en una sola fila alineada', () => {
    const el = raiz(montar());
    const bloque = el.querySelector<HTMLElement>('[data-slot=acciones-escritorio]')!;
    expect(bloque.className).toContain('max-[599.98px]:hidden');
    expect(bloque.className).toContain('items-center');
    expect(bloque.querySelector('hlm-switch')).not.toBeNull();
  });

  it('el slug monoespaciado conserva el texto entero y puede envolver sin depender de un title nativo', () => {
    const el = raiz(montar());
    const slug = [...el.querySelectorAll<HTMLElement>('[data-slot=lista-movil] small')].find((s) =>
      s.textContent?.includes('org-a-con-un-slug-bastante-largo-para-no-caber'),
    )!;
    expect(slug.className).toContain('[overflow-wrap:anywhere]');
    expect(slug.className).not.toContain('truncate');
    expect(slug.className).toContain('font-mono');
    expect(slug.textContent).toContain('org-a-con-un-slug-bastante-largo-para-no-caber');
    expect(slug.hasAttribute('title')).toBe(false);
  });

  it('la organización predeterminada lleva su marca en la fila', () => {
    const el = raiz(montar());
    const primera = el.querySelector<HTMLElement>('[data-slot=lista-movil] li')!;
    expect(primera.textContent).toContain('Por defecto');
  });
});
