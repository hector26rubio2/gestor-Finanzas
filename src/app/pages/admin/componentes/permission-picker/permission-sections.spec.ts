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
it('el interruptor refleja los permisos y la bandera de la organización', () => {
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
  c.bulkChange.subscribe(({ items, value }) => {
    const codes = items.map((item) => item.code);
    if (value) permisos.update((p) => [...new Set([...p, ...codes])]);
    else permisos.update((p) => p.filter((code) => !codes.includes(code)));
  });
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const btn = root.querySelector<HTMLButtonElement>('button[role=switch]')!;
  expect(btn.getAttribute('aria-checked')).toBe('false');
  btn.click();
  fixture.detectChanges();
  expect(permisos()).toEqual(['importacion.ver']);
  expect(btn.getAttribute('aria-checked')).toBe('true');
  expect(root.querySelectorAll('[data-slot=fila-permiso]')).toHaveLength(2);
  permisos.set(['importacion.previsualizacion.ver']);
  fixture.detectChanges();
  btn.click();
  fixture.detectChanges();
  expect(permisos()).toEqual([]);
  expect(btn.getAttribute('aria-checked')).toBe('false');
  btn.click();
  fixture.detectChanges();
  expect(permisos()).toEqual(['importacion.previsualizacion.ver']);
  btn.click();
  fixture.detectChanges();
  fixture.componentRef.setInput('borrador', 'otro-rol');
  fixture.detectChanges();
  btn.click();
  fixture.detectChanges();
  expect(permisos()).toEqual(['importacion.ver']);
  permisos.set([]);
  fixture.detectChanges();
  expect(btn.getAttribute('aria-checked')).toBe('false');
  activa.set(false);
  fixture.detectChanges();
  expect(root.querySelector('button[role=switch]')).toBeNull();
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
  fixture.componentInstance.bulkChange.subscribe(cambios);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const plegar = root.querySelector<HTMLButtonElement>('button[data-slot=plegar-permisos]')!;
  const estado = () => root.querySelector<HTMLElement>('[role=switch]')?.getAttribute('aria-checked');
  expect(estado()).toBe('true');
  expect(plegar.getAttribute('aria-expanded')).toBe('false');

  plegar.click();
  fixture.detectChanges();
  expect(root.querySelector('[data-permiso="importacion.ver"]')).not.toBeNull();
  flag.set(false);
  fixture.detectChanges();
  expect(estado()).toBe('true');
  expect(root.querySelector<HTMLElement>('[role=switch]')?.hasAttribute('disabled')).toBe(true);
  expect(root.querySelector('[data-permiso="importacion.ver"]')).not.toBeNull();
  plegar.click();
  fixture.detectChanges();
  expect(root.querySelector('[data-permiso="importacion.ver"]')).toBeNull();
  expect(estado()).toBe('true');
  plegar.click();
  fixture.detectChanges();
  expect(root.querySelector('[data-permiso="importacion.ver"]')).not.toBeNull();
  expect(permisos()).toEqual(['importacion.ver']);
  expect(cambios).not.toHaveBeenCalled();
});
