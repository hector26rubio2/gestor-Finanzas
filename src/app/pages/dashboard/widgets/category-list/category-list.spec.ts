import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { RUNTIME_CONFIG } from '@core/session';
import { CategoryListComponent } from './category-list';

function montar() {
  window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'https://api.example.test' };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [{ provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test' } }],
  });
  const fixture = TestBed.createComponent(CategoryListComponent);
  fixture.componentRef.setInput('items', [
    { name: 'Mercado', value: 500_000, percent: 70, color: '#115e59' },
    { name: 'Hogar', value: 220_000, percent: 30, color: '#b45309' },
  ]);
  fixture.componentRef.setInput('selected', 'Hogar');
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('lista de categorías', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('muestra el nombre de cada categoría y su porcentaje', () => {
    const texto = montar().textContent ?? '';
    expect(texto).toContain('Mercado');
    expect(texto).toContain('Hogar');
    expect(texto).toContain('70 %');
  });

  it('es una lista plana separada por líneas y sin elementos itálicos sueltos', () => {
    const raiz = montar();
    expect(raiz.querySelector('ul')?.className).toContain('divide-y');
    expect(raiz.querySelectorAll('i').length).toBe(0);
    expect(raiz.querySelectorAll('button.border').length).toBe(0);
  });

  it('marca la categoría elegida', () => {
    const marcados = montar().querySelectorAll('button[data-selected=true]');
    expect(marcados.length).toBe(1);
    expect(marcados[0].textContent).toContain('Hogar');
  });
});
