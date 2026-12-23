import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdministrationApi, ApiPermissionDescriptor } from '@core/api';
import { Pantalla } from '@ui/pantalla';
import { RemoteBootstrap } from '@core/session';
import { AppStore, CAPABILITIES } from '@core/state';
import { ADMIN_STORE_PROVIDERS } from '@pages/admin/admin.providers';
import { AdminPermissionsStore } from '@pages/admin/stores/admin-permissions.store';
import { PermissionCatalogComponent } from './permission-catalog';

const permiso = (code: string, description: string, level = 1): ApiPermissionDescriptor => ({
  code,
  resource: code.split('.')[0],
  action: 1,
  level,
  description,
});

const CATALOGO = [
  permiso('cuentas.ver', 'Ver cuentas'),
  permiso('cuentas.crear', 'Crear cuentas'),
  permiso('dashboard.ver', 'Ver el tablero'),
];

const api = {
  setPermissionDescription: vi.fn(() => of(undefined)),
  superAdminPermissions: vi.fn(() => of(CATALOGO)),
};
const toast = { set: vi.fn() };

function montar(puedeEditar = true, tableta = false) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      ...ADMIN_STORE_PROVIDERS,
      ...(tableta ? [{ provide: Pantalla, useValue: { dispositivo: () => 'tableta', tamano: () => 'medio' } }] : []),
      { provide: AdministrationApi, useValue: api },
      { provide: RemoteBootstrap, useValue: { pollSession: vi.fn() } },
      { provide: AppStore, useValue: { runtime: { mode: 'api' }, toast } },
      { provide: CAPABILITIES, useValue: { allows: () => puedeEditar } },
    ],
  });
  const permisos = TestBed.inject(AdminPermissionsStore);
  permisos.catalog.set(CATALOGO);
  const fixture = TestBed.createComponent(PermissionCatalogComponent);
  fixture.detectChanges();
  return { permisos, catalogo: fixture.componentInstance.f, fixture };
}

describe('Administración: catálogo de capacidades', () => {
  beforeEach(() => vi.clearAllMocks());

  it('en tableta pagina permisos filtrados de diez en diez dentro del catálogo', async () => {
    const { permisos, fixture, catalogo } = montar(true, true);
    permisos.catalog.set(Array.from({ length: 23 }, (_, i) => permiso('cuentas.accion' + i, 'Acción ' + i)));
    catalogo.abierto.set(true);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const filas = () => Array.from(raiz.querySelectorAll('[data-slot="catalogo-fila"]'));
    expect(filas()).toHaveLength(10);
    const pagina = (numero: string) =>
      Array.from(raiz.querySelectorAll<HTMLButtonElement>('fin-pager button')).find(
        (boton) => boton.textContent.trim() === numero,
      );
    pagina('2')?.click();
    fixture.detectChanges();
    expect(filas()[0]?.textContent).toContain('cuentas.accion10');
    pagina('3')?.click();
    fixture.detectChanges();
    expect(filas()).toHaveLength(3);
    const filtro = raiz.querySelector<HTMLInputElement>('input[type="search"]')!;
    filtro.value = 'accion0';
    filtro.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(filas()).toHaveLength(1);
    expect(filas()[0]?.textContent).toContain('cuentas.accion0');
  });

  describe('listar', () => {
    it('agrupa por recurso, en el orden en que llegan', () => {
      const { catalogo } = montar();

      expect(catalogo.grupos().map((g) => [g.recurso, g.permisos.length])).toEqual([
        ['cuentas', 2],
        ['dashboard', 1],
      ]);
    });

    it('filtra por código o por descripción, sin importar mayúsculas', () => {
      const { catalogo } = montar();

      catalogo.filtro.set('CREAR');
      expect(catalogo.visibles().map((p) => p.code)).toEqual(['cuentas.crear']);

      catalogo.filtro.set('tablero');
      expect(catalogo.visibles().map((p) => p.code)).toEqual(['dashboard.ver']);

      catalogo.filtro.set('   ');
      expect(catalogo.visibles()).toHaveLength(3);
    });

    it('un filtro sin resultados deja los grupos vacíos', () => {
      const { catalogo } = montar();

      catalogo.filtro.set('zzz');

      expect(catalogo.grupos()).toEqual([]);
    });
  });

  describe('editar una descripción', () => {
    it('solo cuenta como cambiada si difiere de la guardada', () => {
      const { catalogo } = montar();
      const ver = CATALOGO[0];

      expect(catalogo.cambiado(ver)).toBe(false);
      catalogo.escribir(ver.code, 'Ver cuentas');
      expect(catalogo.cambiado(ver)).toBe(false);
      catalogo.escribir(ver.code, '  Mirar las cuentas ');
      expect(catalogo.cambiado(ver)).toBe(true);
    });

    it('guardar manda la descripción sin espacios, recarga el catálogo y limpia el borrador', async () => {
      const { permisos, catalogo } = montar();
      const ver = CATALOGO[0];
      const nuevo = [permiso('cuentas.ver', 'Mirar las cuentas'), ...CATALOGO.slice(1)];
      api.superAdminPermissions.mockReturnValueOnce(of(nuevo));
      catalogo.escribir(ver.code, '  Mirar las cuentas ');

      await catalogo.guardar(ver);

      expect(api.setPermissionDescription).toHaveBeenCalledWith('cuentas.ver', 'Mirar las cuentas');
      expect(permisos.catalog()[0].description).toBe('Mirar las cuentas');
      expect(catalogo.borradores()['cuentas.ver']).toBeUndefined();
      expect(catalogo.guardando()).toBeNull();
      expect(toast.set).toHaveBeenCalledTimes(1);
    });

    it('guardar sin cambios no llama al servidor', async () => {
      const { catalogo } = montar();

      await catalogo.guardar(CATALOGO[0]);

      expect(api.setPermissionDescription).not.toHaveBeenCalled();
    });

    it('sin permiso de editar no se guarda aunque haya borrador', async () => {
      const { catalogo } = montar(false);
      catalogo.escribir('cuentas.ver', 'Otra cosa');

      await catalogo.guardar(CATALOGO[0]);

      expect(catalogo.puedeEditar).toBe(false);
      expect(api.setPermissionDescription).not.toHaveBeenCalled();
    });

    it('restablecer manda una descripción vacía, que el servidor toma como «la de fábrica»', async () => {
      const { catalogo } = montar();

      await catalogo.restablecer(CATALOGO[1]);

      expect(api.setPermissionDescription).toHaveBeenCalledWith('cuentas.crear', null);
    });

    it('si el servidor falla avisa, conserva el borrador y suelta el botón', async () => {
      const { catalogo } = montar();
      api.setPermissionDescription.mockReturnValueOnce(throwError(() => new Error('No se pudo')));
      catalogo.escribir('cuentas.ver', 'Algo nuevo');

      await catalogo.guardar(CATALOGO[0]);

      expect(toast.set).toHaveBeenCalledWith('No se pudo');
      expect(catalogo.borradores()['cuentas.ver']).toBe('Algo nuevo');
      expect(catalogo.guardando()).toBeNull();
    });
  });

  describe('lo que ven los roles', () => {
    it('al guardar un rol solo viajan permisos que existen en el catálogo', () => {
      const { permisos } = montar();

      expect(permisos.conocidos(['cuentas.ver', 'inventado.ver', 'dashboard.ver'])).toEqual([
        'cuentas.ver',
        'dashboard.ver',
      ]);
    });

    it('con el catálogo aún sin cargar no se descarta nada', () => {
      const { permisos } = montar();
      permisos.catalog.set([]);

      expect(permisos.conocidos(['cuentas.ver', 'otro.ver'])).toEqual(['cuentas.ver', 'otro.ver']);
    });

    it('los grupos del selector de roles siguen al catálogo cuando cambia una descripción', async () => {
      const { permisos } = montar();
      const nuevo = [permiso('cuentas.ver', 'Mirar las cuentas'), ...CATALOGO.slice(1)];
      api.superAdminPermissions.mockReturnValueOnce(of(nuevo));

      await permisos.guardarDescripcion('cuentas.ver', 'Mirar las cuentas');

      expect(permisos.groups()[0].items[0].description).toBe('Mirar las cuentas');
    });
  });

  describe('presentación', () => {
    afterEach(() => {
      document.body.querySelectorAll('.cdk-overlay-container *').forEach((nodo) => nodo.remove());
    });

    const raiz = (fixture: ComponentFixture<unknown>) => fixture.nativeElement as HTMLElement;
    const hojaAbierta = () => document.body.querySelector<HTMLElement>('.cdk-overlay-container');
    const textos = (nodos: Iterable<Element>) => [...nodos].map((n) => (n.textContent ?? '').trim());

    it('arranca colapsado: sin lista de permisos y con un botón que la abre', () => {
      const { fixture } = montar();

      const boton = raiz(fixture).querySelector<HTMLButtonElement>('[data-slot=abrir-catalogo]')!;
      expect(boton.getAttribute('aria-expanded')).toBe('false');
      expect(raiz(fixture).querySelectorAll('li').length).toBe(0);
    });

    it('al abrirlo agrupa por sección, con el texto completo y el código de cada permiso', () => {
      const { fixture, catalogo } = montar();
      catalogo.abierto.set(true);
      fixture.detectChanges();

      const el = raiz(fixture);
      expect(el.querySelectorAll('[data-slot=catalogo-seccion]').length).toBe(2);
      const fila = el.querySelector<HTMLElement>('[data-slot=catalogo-fila]')!;
      expect(fila.textContent).toContain('Ver cuentas');
      expect(fila.textContent).toContain('cuentas.ver');
      expect(fila.querySelector('code')!.className).toContain('font-mono');
      expect(fila.className).toContain('min-h-11');
      expect(el.querySelector('ul')!.className).toContain('divide-y');
    });

    it('la lista no tiene campos de texto en línea', () => {
      const { fixture, catalogo } = montar();
      catalogo.abierto.set(true);
      fixture.detectChanges();

      expect(raiz(fixture).querySelectorAll('li input, li textarea').length).toBe(0);
    });

    it('tocar una fila abre la hoja con el campo, Guardar y Restaurar con texto', async () => {
      const { fixture, catalogo } = montar();
      catalogo.abierto.set(true);
      fixture.detectChanges();

      raiz(fixture).querySelector<HTMLButtonElement>('[data-slot=catalogo-fila]')!.click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      const hoja = hojaAbierta()!;
      expect(hoja.querySelector('textarea')).not.toBeNull();
      const botones = textos(hoja.querySelectorAll('button'));
      expect(botones.some((t) => t.includes('Guardar'))).toBe(true);
      expect(botones.some((t) => t.includes('Restaurar texto original'))).toBe(true);
      expect(botones.some((t) => t.includes('Cancelar'))).toBe(true);
    });

    it('sin permiso de editar la fila no abre la hoja', () => {
      const { fixture, catalogo } = montar(false);
      catalogo.abierto.set(true);
      fixture.detectChanges();

      const fila = raiz(fixture).querySelector<HTMLButtonElement>('[data-slot=catalogo-fila]')!;
      expect(fila.disabled).toBe(true);
    });
  });
});
