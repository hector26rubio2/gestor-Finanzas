import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { TamanoDePantalla } from '@ui/pantalla';
import { KpiGridComponent } from './kpi-grid';

@Component({
  imports: [KpiGridComponent],
  template: `<fin-kpi-grid
    ><div>uno</div>
    <div>dos</div></fin-kpi-grid
  >`,
})
class Anfitrion {}

function rejilla(tamano: TamanoDePantalla): HTMLElement {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [pantallaDe(tamano)] });
  const fixture = TestBed.createComponent(Anfitrion);
  fixture.detectChanges();
  return (fixture.nativeElement as HTMLElement).querySelector('fin-kpi-grid') as HTMLElement;
}

describe('rejilla de indicadores', () => {
  it('en teléfono reparte todos en dos columnas, sin desplazamiento lateral y con nombre', () => {
    const franja = rejilla('compacto');
    expect(franja.classList).toContain('compacto:grid-cols-2');
    expect(franja.className).toContain('compacto:*:last:odd:col-span-full');
    expect(franja.className).not.toContain('overflow-x');
    expect(franja.children).toHaveLength(2);
    expect(franja.getAttribute('role')).toBe('group');
    expect(franja.getAttribute('aria-label')).toBeTruthy();
  });

  it.each<TamanoDePantalla>(['compacto', 'medio', 'amplio', 'expandido'])(
    'en %s no es una parada de teclado',
    (tamano) => {
      expect(rejilla(tamano).hasAttribute('tabindex')).toBe(false);
    },
  );
});
