import { TestBed } from '@angular/core/testing';
import { DashboardFachada } from '../../dashboard.fachada';
import { inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { AppStore, CAPABILITIES } from '@core/state';
import { beforeEach, describe, expect, it } from 'vitest';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { CategoryListComponent } from './category-list';

function montar(
  items: unknown[] = [
    { name: 'Mercado', value: 500_000, percent: 70, color: '#115e59' },
    { name: 'Hogar', value: 220_000, percent: 30, color: '#b45309' },
  ],
) {
  window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'https://api.example.test' };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      {
        provide: DashboardFachada,
        useFactory: () => {
          const store = inject(AppStore);
          const capacidades = inject(CAPABILITIES);
          return {
            i18n: inject(I18nService),
            dinero: (valor: number, moneda?: string) => store.money(valor, moneda),
            permite: (permiso: string) => capacidades.allows(permiso),
          };
        },
      },
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test' } },
    ],
  });
  const fixture = TestBed.createComponent(CategoryListComponent);
  fixture.componentRef.setInput('items', items);
  fixture.componentRef.setInput('emptyText', 'Sin gastos');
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

  it('sin datos muestra el anillo fantasma con el mensaje', () => {
    const fantasma = montar([]).querySelector('fin-grafica-fantasma');
    expect(fantasma).not.toBeNull();
    expect(fantasma?.querySelector('[aria-label]')?.getAttribute('aria-label')).toBe('Sin gastos');
  });

  it('marca la categoría elegida', () => {
    const marcados = montar().querySelectorAll('button[data-selected=true]');
    expect(marcados.length).toBe(1);
    expect(marcados[0].textContent).toContain('Hogar');
  });
});
