import { Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AdministrationApi } from '@core/api';
import { P } from '@core/session';
import { RemoteBootstrap } from '@core/session';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { Dispositivo, Pantalla, TamanoDePantalla } from '@ui/pantalla';
import { AdminComponent } from './admin';
import { AdminFachada } from './admin-fachada';

const pagina = <T>(items: T[]) => ({ items, page: 1, size: 10, total: items.length, totalPages: 1, hasNext: false });

const ORGANIZACION = { id: 'o1', name: 'Casa', isActive: true, isDefault: true, currency: 'COP', memberCount: 2 };

const usuario = (id: string, displayName: string, isActive: boolean) => ({
  id,
  displayName,
  email: `${id}@ejemplo.test`,
  isActive,
  lastSeenAt: '2026-12-01T10:00:00Z',
  roles: ['Editor'],
  capabilities: [],
  memberships: [
    {
      id: `m-${id}`,
      organizationId: 'o1',
      organizationName: 'Casa',
      status: 'Active',
      effectiveCapabilities: [],
      effectivePermissions: [],
      roles: [],
    },
  ],
});

const api = {
  adminUsers: vi.fn(() => of(pagina([usuario('u1', 'Ana Torres', true), usuario('u2', 'Luis Pérez', false)]))),
  adminOrganizations: vi.fn(() => of(pagina([ORGANIZACION]))),
  superAdminAudit: vi.fn(() => of(pagina([]))),
};

async function montar(tamano: TamanoDePantalla, dispositivo: Dispositivo, ruta = '') {
  const montado = pruebaRender(AdminComponent, {
    session: sesionDe().conCapacidad(
      P.administracion.ver,
      P.administracion.usuarios.listar,
      P.administracion.usuarios.editar,
      P.administracion.organizaciones.listar,
      P.administracion.auditoria.listar,
    ),
    providers: [
      provideRouter([]) as unknown as Provider,
      { provide: AdministrationApi, useValue: api },
      { provide: RemoteBootstrap, useValue: { pollSession: vi.fn() } },
      { provide: Pantalla, useValue: { tamano: signal(tamano), dispositivo: signal(dispositivo) } },
    ],
  });
  montado.cambios();
  await montado.estable();
  montado.cambios();
  await montado.estable();
  montado.cambios();
  const raiz = montado.fixture.nativeElement as HTMLElement;
  void ruta;
  return { ...montado, raiz, hay: (slot: string) => raiz.querySelector(`[data-slot="${slot}"]`) !== null };
}

describe('Administración por dispositivo', () => {
  it('móvil: selector de organización, accesos con icono y miembros como filas, sin tablas', async () => {
    const { raiz, hay } = await montar('compacto', 'movil');

    expect(hay('admin-movil')).toBe(true);
    expect(hay('selector-organizacion')).toBe(true);
    expect(hay('secciones-de-admin')).toBe(true);
    expect(raiz.querySelectorAll('[data-slot="secciones-de-admin"] li').length).toBeGreaterThanOrEqual(4);
    expect(raiz.querySelectorAll('[data-slot="miembros-resumen"] app-fila-de-miembro').length).toBe(2);
    expect(raiz.querySelector('table')).toBeNull();
    expect(hay('admin-escritorio')).toBe(false);
  });

  it('móvil: el acceso a Usuarios abre la lista de miembros con buscador y chips', async () => {
    const { raiz, hay, fixture } = await montar('compacto', 'movil');

    (raiz.querySelector('[data-tour="admin-usuarios"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(hay('lista-de-miembros')).toBe(true);
    expect(hay('chips-de-miembros')).toBe(true);
    expect(hay('cabecera-de-seccion')).toBe(true);
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('tableta: riel de secciones, lista de miembros a la izquierda y detalle a la derecha', async () => {
    const { raiz, hay, fixture } = await montar('medio', 'tableta');

    expect(hay('admin-tableta')).toBe(true);
    expect(hay('riel-de-secciones')).toBe(true);
    (raiz.querySelector('[data-slot="riel-de-secciones"] [data-tour="admin-usuarios"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(hay('usuarios-dos-paneles')).toBe(true);
    expect(hay('lista-de-miembros')).toBe(true);
    expect(hay('detalle-de-miembro')).toBe(true);
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('escritorio: pestañas, barra de herramientas, tabla densa y ficha en panel lateral', async () => {
    const { raiz, hay, fixture } = await montar('expandido', 'escritorio');

    expect(hay('admin-escritorio')).toBe(true);
    expect(hay('pestanas-de-admin')).toBe(true);
    (raiz.querySelector('[data-slot="pestanas-de-admin"] [data-tour="admin-usuarios"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(hay('barra-de-usuarios')).toBe(true);
    expect(hay('tabla-de-usuarios')).toBe(true);
    expect(raiz.querySelectorAll('[data-slot="tabla-de-usuarios"] tbody tr').length).toBe(2);
    expect(hay('panel-de-ficha')).toBe(true);
    expect(raiz.querySelectorAll('[data-slot="tabla-de-usuarios"] fin-chip-estado').length).toBe(2);
  });

  it('ultrawide: tabla, ficha y permisos con actividad a la vez', async () => {
    const { raiz, hay, fixture } = await montar('ultra', 'ultra');

    (raiz.querySelector('[data-slot="riel-de-admin"] [data-tour="admin-usuarios"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const fachada = fixture.debugElement.injector.get(AdminFachada);
    fachada.elegirUsuario('u1');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(hay('admin-ultra')).toBe(true);
    expect(hay('tabla-de-usuarios')).toBe(true);
    expect(hay('ficha-del-usuario')).toBe(true);
    expect(hay('permisos-y-auditoria')).toBe(true);
    expect(hay('actividad-del-usuario')).toBe(true);
    expect(api.superAdminAudit).toHaveBeenCalledWith(1, 8, { userId: 'u1' });
  });
});
