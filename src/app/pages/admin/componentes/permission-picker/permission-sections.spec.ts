import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AdminFlagsStore } from '@pages/admin/stores/admin-flags.store';
import { AdminStore } from '@pages/admin/admin.store';
import { FlagsFachada } from '../flags/flags.fachada';
import { PermissionSectionsComponent } from './permission-sections';

function montar() {
  const activa = signal(true);
  const flags = {
    organizationFlagsOf: () => [{ key: 'import', isEnabled: activa() }],
    cargarBanderasDe: vi.fn(),
    platformFlags: () => [{ key: 'import', isEnabled: true }],
  };
  TestBed.configureTestingModule({
    providers: [
      FlagsFachada,
      {
        provide: AdminStore,
        useValue: { organizations: signal([]), organizacionId: signal(''), organizacionActual: signal(null) },
      },
      { provide: AdminFlagsStore, useValue: flags },
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
    ],
  });
  return activa;
}
it('encuentra la bandera de carga por nombre, clave o importador', () => {
  montar();
  const f = TestBed.inject(FlagsFachada);
  for (const term of ['import', 'importador', 'importación', 'Carga historica']) {
    f.buscar(term);
    expect(f.rows().map((x) => x.key)).toEqual(['import']);
  }
});
it('el grupo no concede permisos al abrirse y cada selección es independiente', () => {
  const activa = montar();
  const fixture = TestBed.createComponent(PermissionSectionsComponent);
  const c = fixture.componentInstance;
  const permisos = signal<string[]>([]);
  const items = ['importacion.previsualizacion.ver', 'importacion.ver'].map((code) => ({
    code,
    resource: 'importacion',
    action: 1,
    level: 1,
    description: code,
  }));
  fixture.componentRef.setInput('organizationId', 'org1');
  fixture.componentRef.setInput('groups', [{ name: 'importacion', items }]);
  fixture.componentRef.setInput('checked', (code: string) => permisos().includes(code));
  c.toggled.subscribe((code) =>
    permisos.update((p) => (p.includes(code) ? p.filter((x) => x !== code) : [...p, code])),
  );
  c.accesoRetirado.subscribe((codes) =>
    permisos.update((actuales) => actuales.filter((code) => !codes.includes(code))),
  );
  fixture.componentRef.setInput('colapsables', true);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const plegar = root.querySelector<HTMLButtonElement>('button[data-slot=plegar-permisos]')!;
  expect(root.querySelector('[role=switch]')).toBeNull();
  plegar.click();
  fixture.detectChanges();
  expect(permisos()).toEqual([]);
  expect(root.querySelectorAll('[data-slot=fila-permiso]')).toHaveLength(2);
  const permiso = root.querySelector<HTMLButtonElement>('[data-permiso="importacion.ver"] [role=checkbox]')!;
  permiso.click();
  fixture.detectChanges();
  expect(permisos()).toEqual(['importacion.ver']);
  permiso.click();
  fixture.detectChanges();
  expect(permisos()).toEqual([]);
  plegar.click();
  fixture.detectChanges();
  plegar.click();
  fixture.detectChanges();
  expect(permisos()).toEqual([]);
  permisos.set(['importacion.ver', 'importacion.previsualizacion.ver', 'movimientos.ver']);
  fixture.detectChanges();
  const acceso = root.querySelector<HTMLButtonElement>('[data-slot=acceso-modulo]')!;
  expect(acceso.getAttribute('role')).toBeNull();
  expect(acceso.getAttribute('data-has-access')).toBe('true');
  acceso.click();
  fixture.detectChanges();
  expect(permisos()).toEqual(['movimientos.ver']);
  expect(acceso.getAttribute('data-has-access')).toBe('false');
  if (plegar.getAttribute('aria-expanded') === 'true') plegar.click();
  fixture.detectChanges();
  acceso.click();
  fixture.detectChanges();
  expect(plegar.getAttribute('aria-expanded')).toBe('true');
  expect(permisos()).toEqual(['movimientos.ver']);
  expect(acceso.getAttribute('data-has-access')).toBe('false');
  permisos.set([]);
  activa.set(false);
  fixture.detectChanges();
  expect(root.querySelector('[data-slot=seccion-permisos]')).toBeNull();
});

it('plegar, desplegar y recibir una bandera desactivada conserva los permisos guardados', () => {
  const flag = montar();
  const fixture = TestBed.createComponent(PermissionSectionsComponent);
  const permisos = signal(['importacion.ver']);
  const items = [{ code: 'importacion.ver', resource: 'importacion', action: 1, level: 1, description: 'Leer carga' }];
  fixture.componentRef.setInput('organizationId', 'org1');
  fixture.componentRef.setInput('borrador', 'rol-existente');
  fixture.componentRef.setInput('colapsables', true);
  fixture.componentRef.setInput('groups', [{ name: 'importacion', items }]);
  fixture.componentRef.setInput('checked', (code: string) => permisos().includes(code));
  const cambios = vi.fn();
  fixture.componentInstance.toggled.subscribe(cambios);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const plegar = root.querySelector<HTMLButtonElement>('button[data-slot=plegar-permisos]')!;
  expect(plegar.getAttribute('aria-expanded')).toBe('false');

  plegar.click();
  fixture.detectChanges();
  expect(root.querySelector('[data-permiso="importacion.ver"]')).not.toBeNull();
  flag.set(false);
  fixture.detectChanges();
  expect(
    root.querySelector<HTMLElement>('[data-permiso="importacion.ver"] [role=checkbox]')?.hasAttribute('disabled'),
  ).toBe(true);
  expect(root.querySelector('[data-permiso="importacion.ver"]')).not.toBeNull();
  plegar.click();
  fixture.detectChanges();
  expect(root.querySelector('[data-permiso="importacion.ver"]')).toBeNull();
  plegar.click();
  fixture.detectChanges();
  expect(root.querySelector('[data-permiso="importacion.ver"]')).not.toBeNull();
  expect(permisos()).toEqual(['importacion.ver']);
  expect(cambios).not.toHaveBeenCalled();
});
