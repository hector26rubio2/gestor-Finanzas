import { Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { AdministrationApi } from '@core/api';
import { P } from '@core/modelo';
import { RemoteBootstrap } from '@core/session';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { Dispositivo, Pantalla, TamanoDePantalla, orientacionDe } from '@ui/pantalla';
import { AdminComponent } from './admin';
import { AdminFachada } from './admin.fachada';
import { AdminStore } from './admin.store';

const pagina = <T>(items: T[]) => ({ items, page: 1, size: 10, total: items.length, totalPages: 1, hasNext: false });

const ORGANIZACION = {
  id: 'o1',
  name: 'Casa',
  isActive: true,
  isDefault: true,
  currency: 'COP',
  slug: 'casa',
  baseCurrency: 'COP',
  createdAt: '2026-01-01T00:00:00Z',
  memberCount: 2,
};

const ROL = {
  id: 'r1',
  name: 'Editor',
  description: 'Puede crear y editar movimientos, cuentas y presupuestos de la organización',
  organizationId: 'o1',
  organizationName: 'Casa',
  capabilities: [],
  permissions: ['movimientos.ver', 'cuentas.ver'],
  isSystem: false,
  isActive: true,
};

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
  adminRoles: vi.fn(() => of(pagina([ROL]))),
  superAdminAudit: vi.fn(() =>
    of(
      pagina([
        {
          id: 'e1',
          userId: 'u1',
          action: 'movement.created',
          entityType: 'movement',
          entityId: null,
          traceId: 'abcdef0123456789',
          changesJson: null,
          createdAt: '2026-12-01T10:00:00Z',
        },
      ]),
    ),
  ),
};

async function montar(tamano: TamanoDePantalla, dispositivo: Dispositivo, superadministrador = false) {
  const montado = pruebaRender(AdminComponent, {
    session: sesionDe().conCapacidad(
      ...(superadministrador ? ['superadmin'] : [P.administracion.organizacion.gestionar]),
      P.administracion.ver,
      P.administracion.usuarios.listar,
      P.administracion.usuarios.editar,
      P.administracion.usuarios.deshabilitar,
      P.administracion.organizaciones.listar,
      P.administracion.roles.listar,
      P.administracion.roles.editar,
      P.administracion.auditoria.listar,
    ),
    providers: [
      provideRouter([]) as unknown as Provider,
      { provide: AdministrationApi, useValue: api },
      { provide: RemoteBootstrap, useValue: { pollSession: vi.fn() } },
      {
        provide: Pantalla,
        useValue: {
          tamano: signal(tamano),
          dispositivo: signal(dispositivo),
          orientacion: signal(orientacionDe(tamano, false)),
        },
      },
    ],
  });
  montado.cambios();
  await montado.estable();
  montado.cambios();
  await montado.estable();
  montado.cambios();
  const raiz = montado.fixture.nativeElement as HTMLElement;

  return { ...montado, raiz, hay: (slot: string) => raiz.querySelector(`[data-slot="${slot}"]`) !== null };
}

describe('Administración por dispositivo', () => {
  beforeAll(async () => {
    // Carga los módulos diferidos antes de medir el renderizado de cada dispositivo.
    await Promise.all([
      import('./vistas/movil/admin-movil/admin-movil'),
      import('./vistas/tableta/admin-tableta/admin-tableta'),
      import('./vistas/escritorio/admin-escritorio/admin-escritorio'),
      import('./vistas/ultra/admin-ultra/admin-ultra'),
    ]);
  });

  it('móvil: selector de organización, accesos con icono y miembros como filas, sin tablas', async () => {
    const { raiz, hay } = await montar('compacto', 'movil');

    expect(hay('admin-movil')).toBe(true);
    expect(raiz.querySelectorAll('h1')).toHaveLength(1);
    expect(raiz.querySelector('h1')?.textContent?.trim()).toBe('Administración');
    expect(hay('selector-organizacion')).toBe(true);
    expect(hay('secciones-de-admin')).toBe(true);
    expect(raiz.querySelectorAll('[data-slot="secciones-de-admin"] li').length).toBeGreaterThanOrEqual(4);
    expect(raiz.querySelectorAll('[data-slot="miembros-resumen"] app-fila-de-miembro').length).toBe(2);
    expect(raiz.querySelector('table')).toBeNull();
    expect(hay('admin-escritorio')).toBe(false);
  });

  it('móvil: superadmin conserva un único selector gestionado al entrar y salir de cada sección', async () => {
    const { raiz, fixture } = await montar('compacto', 'movil', true);
    const fachada = fixture.debugElement.injector.get(AdminFachada);
    const selector = () => raiz.querySelectorAll('app-admin-movil app-selector-de-organizacion fin-select');
    expect(selector().length).toBe(1);
    for (const id of ['summary', 'users', 'roles', 'organizations', 'audit'] as const) {
      fachada.abrirSeccion(id);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(selector().length, id).toBe(1);
      expect(raiz.querySelectorAll('h1'), id).toHaveLength(1);
      fachada.volverAlInicio();
      fixture.detectChanges();
      expect(selector().length, id).toBe(1);
      expect(raiz.querySelectorAll('h1'), id).toHaveLength(1);
    }
  });

  it('móvil: el acceso a Usuarios abre la lista de miembros con buscador y chips', async () => {
    const { raiz, hay, fixture } = await montar('compacto', 'movil');

    (raiz.querySelector('[data-seccion="users"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(hay('lista-de-miembros')).toBe(true);
    expect(hay('barra-movil')).toBe(true);
    expect(raiz.querySelector('[data-slot="abrir-filtros"]')).not.toBeNull();
    expect(hay('cabecera-de-seccion')).toBe(false);
    expect(raiz.querySelector('[data-slot="segmentos-de-admin"] [aria-selected="true"]')?.textContent).toContain(
      'Usuarios',
    );
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('móvil: la lista de miembros trae avatar, correo, rol secundario y chip de estado por fila', async () => {
    const { raiz, fixture } = await montar('compacto', 'movil');

    (raiz.querySelector('[data-seccion="users"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const filas = raiz.querySelectorAll('[data-slot="lista-de-miembros"] app-fila-de-miembro');
    expect(filas.length).toBe(2);
    const primera = filas[0] as HTMLElement;
    expect(primera.querySelector('fin-avatar')).not.toBeNull();
    expect(primera.querySelector('[data-slot="correo-de-miembro"]')?.textContent?.trim()).toBe('u1@ejemplo.test');
    expect(primera.querySelector('[data-slot="correo-de-miembro"]')?.hasAttribute('title')).toBe(false);
    expect(primera.querySelector('[data-slot="rol-de-miembro"]')?.textContent?.trim()).toBe('Editor');
    expect(primera.querySelector('[data-slot="chip-estado"]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="lista-de-miembros"] [class*="overflow-y-auto"]')).toBeNull();
  });

  it('móvil: el resumen de miembros no lleva botón de añadir suelto y ofrece ver todos', async () => {
    const { raiz } = await montar('compacto', 'movil');

    expect(raiz.querySelector('[data-slot="miembros-resumen"] fin-icon[name="plus"]')).toBeNull();
    expect(raiz.querySelector('[data-slot="miembros-ver-todos"]')).not.toBeNull();
  });

  it('móvil: ficha en hoja con acceso, roles y permisos efectivos agrupados', async () => {
    const { fixture, hay } = await montar('compacto', 'movil');
    fixture.debugElement.injector.get(AdminFachada).elegirUsuario('u1');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const cuerpo = document.body;
    expect(cuerpo.querySelector('[data-slot="hoja-subtitulo"]')?.textContent).toContain('u1@ejemplo.test');
    expect(cuerpo.querySelector('app-admin-fila-interruptor')).toBeNull();
    expect(cuerpo.querySelector('fin-select')).toBeNull();
    expect(cuerpo.querySelector('[data-slot="hoja-pie"] button')).not.toBeNull();
    const filas = cuerpo.querySelectorAll<HTMLButtonElement>('[data-slot="fila-con-valor"]');
    expect(filas.length).toBe(2);
    expect(cuerpo.querySelector('[role="radiogroup"]')).toBeNull();
    filas[0].click();
    fixture.detectChanges();
    expect(cuerpo.querySelector('[role="radiogroup"]')).not.toBeNull();
    expect(cuerpo.querySelectorAll('[data-slot="opcion-rol"]').length).toBe(1);
    cuerpo.querySelectorAll<HTMLButtonElement>('[data-slot="fila-con-valor"]')[1].click();
    fixture.detectChanges();
    expect(cuerpo.querySelector('[data-slot="permisos-efectivos"]')).not.toBeNull();
    expect(hay('admin-movil')).toBe(true);
  });

  it('móvil: superadministración conserva el control de acceso en la ficha', async () => {
    const { fixture } = await montar('compacto', 'movil', true);
    fixture.debugElement.injector.get(AdminFachada).elegirUsuario('u2');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(document.body.querySelector('[data-slot="hoja-subtitulo"]')?.textContent).toContain('u2@ejemplo.test');
    expect(document.body.querySelector('app-admin-fila-interruptor')).not.toBeNull();
  });

  it.each(['roles', 'organizations', 'audit'])(
    'móvil: %s conserva la lista táctil y la hoja de detalle',
    async (id) => {
      const { raiz, fixture } = await montar('compacto', 'movil', id === 'organizations');

      (raiz.querySelector(`[data-seccion="${id}"]`) as HTMLButtonElement).click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      const tabla = raiz.querySelector('table');
      expect(tabla?.closest('[class*="max-[599.98px]:hidden"]')).not.toBeNull();
      const lista = raiz.querySelector('app-admin-lista-movil [data-slot="lista-movil"]');
      expect(lista).not.toBeNull();
      expect(lista?.querySelectorAll('li').length).toBe(1);
      (lista?.querySelector('li button') as HTMLButtonElement).click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(document.body.querySelector('.cdk-overlay-container [role="dialog"]')).not.toBeNull();
    },
  );

  it('tableta vertical: tabla de usuarios y ficha en panel lateral', async () => {
    const { raiz, hay, fixture } = await montar('medio', 'tableta');
    expect(hay('navegacion-de-admin')).toBe(true);
    (raiz.querySelector('[data-slot="riel-de-admin"] [data-seccion="users"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(raiz.querySelectorAll('[data-slot="tabla-de-usuarios"] tbody tr').length).toBe(2);
    const panel = () => document.body.querySelector('[data-testid="gestion-usuario-tableta"]');
    expect(panel()).toBeNull();
    (raiz.querySelector('[data-slot="tabla-de-usuarios"] tbody tr') as HTMLElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(panel()?.getAttribute('data-side')).toBe('right');
    expect(panel()?.textContent).toContain('u1@ejemplo.test');
    expect(panel()?.querySelector('[data-slot="pestanas-de-ficha"]')).not.toBeNull();
  });

  it('tableta horizontal: secciones, tabla y ficha en tres columnas, sin panel encima', async () => {
    const { raiz, hay, fixture } = await montar('amplio', 'tableta');
    (raiz.querySelector('[data-slot="riel-de-admin"] [data-seccion="users"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (raiz.querySelector('[data-slot="tabla-de-usuarios"] tbody tr') as HTMLElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(document.body.querySelector('[data-testid="gestion-usuario-tableta"]')).toBeNull();
    expect(hay('navegacion-de-admin')).toBe(true);
    expect(hay('tabla-de-usuarios')).toBe(true);
    expect(raiz.querySelector('[data-slot="ficha-del-usuario"]')?.textContent).toContain('u1@ejemplo.test');
  });

  it.each(['medio', 'amplio'] as const)('tableta %s conserva el nombre visible de la organización', async (tamano) => {
    const { raiz, fixture, store } = await montar(tamano, 'tableta');
    const larga = { ...ORGANIZACION, name: 'Organización de Prueba con Nombre Especialmente Largo' };
    store.organization.set(larga);
    fixture.debugElement.injector.get(AdminStore).organizations.set([larga]);
    fixture.detectChanges();
    const nombre = raiz.querySelector('[data-slot="nombre-organizacion"]');
    expect(nombre?.textContent?.trim()).toBe(larga.name);
    expect(nombre?.classList.contains('truncate')).toBe(false);
    expect(raiz.querySelector('[data-slot="selector-organizacion"] fin-select')).toBeNull();
  });

  it('escritorio comparte navegación, tabla y pestañas de la ficha de Ultrawide', async () => {
    const { raiz, hay, fixture } = await montar('expandido', 'escritorio');

    expect(hay('admin-escritorio')).toBe(true);
    expect(hay('admin-vista-compacta')).toBe(true);
    expect(hay('riel-de-admin')).toBe(true);
    (raiz.querySelector('[data-slot="riel-de-admin"] [data-seccion="users"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(hay('tabla-de-usuarios')).toBe(true);
    expect(hay('detalle-de-usuario')).toBe(false);
    fixture.debugElement.injector.get(AdminFachada).elegirUsuario('u1');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(hay('tabla-de-usuarios')).toBe(true);
    expect(hay('permisos-efectivos')).toBe(true);
    expect(raiz.querySelectorAll('[data-slot="ficha-del-usuario"] [role="tab"]')).toHaveLength(4);
    (
      raiz.querySelector('[data-slot="detalle-de-usuario"] button[aria-label="Cerrar panel"]') as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    expect(hay('detalle-de-usuario')).toBe(false);
    expect(hay('tabla-de-usuarios')).toBe(true);
  });

  it('ultrawide: tabla y ficha del usuario con pestañas de permisos, rol y actividad', async () => {
    const { raiz, hay, fixture } = await montar('ultra', 'ultra');

    (raiz.querySelector('[data-slot="riel-de-admin"] [data-seccion="users"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const fachada = fixture.debugElement.injector.get(AdminFachada);
    fachada.elegirUsuario('u1');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(hay('admin-ultra')).toBe(true);
    expect(hay('tabla-de-usuarios')).toBe(true);
    expect(hay('ficha-del-usuario')).toBe(true);
    const ficha = raiz.querySelector('[data-slot="ficha-del-usuario"]')!;
    expect(ficha.querySelectorAll('[role="tab"]')).toHaveLength(4);
    expect(ficha.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toContain('Permisos efectivos');
    expect(hay('permisos-efectivos')).toBe(true);
    expect(api.superAdminAudit).toHaveBeenCalledWith(1, 8, { userId: 'u1' });
  });
});
