import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { BarraDeAvanceComponent } from './barra-de-avance';

function montar(entradas: Record<string, unknown>) {
  TestBed.resetTestingModule();
  const fixture = TestBed.createComponent(BarraDeAvanceComponent);
  for (const [clave, valor] of Object.entries({ etiqueta: 'Alimentación al 88 %', ...entradas }))
    fixture.componentRef.setInput(clave, valor);
  fixture.detectChanges();
  const raiz = fixture.nativeElement as HTMLElement;
  return {
    barra: raiz.querySelector('[role=progressbar]') as HTMLElement,
    relleno: raiz.querySelector('i') as HTMLElement,
  };
}

describe('barra de avance', () => {
  it('expone el progreso a tecnologías de apoyo', () => {
    const { barra } = montar({ porcentaje: 88 });
    expect(barra.getAttribute('aria-valuenow')).toBe('88');
    expect(barra.getAttribute('aria-label')).toBe('Alimentación al 88 %');
  });

  it('limita el ancho entre 0 y 100', () => {
    expect(montar({ porcentaje: 140 }).relleno.style.width).toBe('100%');
    expect(montar({ porcentaje: -5 }).relleno.style.width).toBe('0%');
  });

  it.each([
    ['ok', 'bg-success'],
    ['alerta', 'bg-warning'],
    ['excedido', 'bg-destructive'],
    ['acento', 'bg-primary'],
  ])('el nivel %s pinta %s', (nivel, clase) => {
    expect(montar({ porcentaje: 50, nivel }).relleno.className).toContain(clase);
  });

  it('el grosor fino es más bajo que el normal', () => {
    expect(montar({ porcentaje: 50, grosor: 'fina' }).barra.className).toContain('h-2');
    expect(montar({ porcentaje: 50 }).barra.className).toContain('h-2.5');
  });

  it('el grosor gruesa es más alto que el normal', () => {
    expect(montar({ porcentaje: 50, grosor: 'gruesa' }).barra.className).toContain('h-3');
  });

  it('por defecto rellena con bg-primary y sin color propio', () => {
    const { relleno } = montar({ porcentaje: 50, nivel: 'acento' });
    expect(relleno.className).toContain('bg-primary');
    expect(relleno.style.backgroundColor).toBe('');
  });

  it('con color propio lo usa en el relleno en lugar de la clase del nivel', () => {
    const { relleno } = montar({ porcentaje: 50, color: 'rgb(10, 20, 30)' });
    expect(relleno.style.backgroundColor).toBe('rgb(10, 20, 30)');
    expect(relleno.className).not.toContain('bg-success');
  });
});
