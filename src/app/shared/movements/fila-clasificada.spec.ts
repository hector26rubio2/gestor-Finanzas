import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { FilaClasificadaComponent } from './fila-clasificada';

function montar(compacta: boolean) {
  TestBed.resetTestingModule();
  const fixture = TestBed.createComponent(FilaClasificadaComponent);
  fixture.componentRef.setInput('clase', 'gasto');
  fixture.componentRef.setInput('descripcion', 'Supermercado');
  fixture.componentRef.setInput('importe', '$ 10');
  fixture.componentRef.setInput('compacta', compacta);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('fila clasificada', () => {
  it('por defecto usa icono redondo y descripción en dos líneas', () => {
    const raiz = montar(false);
    expect(raiz.querySelector('[data-clase]')?.className).toContain('rounded-full');
    expect(raiz.querySelector('.line-clamp-2')).not.toBeNull();
  });

  it('compacta usa icono cuadrado de 40 px y descripción en una línea', () => {
    const raiz = montar(true);
    const icono = raiz.querySelector('[data-clase]')!;
    expect(icono.className).toContain('rounded-xl');
    expect(icono.className).toContain('size-10');
    expect(icono.className).not.toContain('rounded-full');
    expect(raiz.querySelector('.line-clamp-2')).toBeNull();
    expect(raiz.querySelector('[data-slot=descripcion]')?.className).toContain('truncate');
  });
});
