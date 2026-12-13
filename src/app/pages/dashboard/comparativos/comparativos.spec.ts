import { inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DashboardFachada } from '../dashboard.fachada';
import { I18nService } from '@core/i18n';
import { beforeEach, describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AppStore, CAPABILITIES } from '@core/state';
import type { Movement } from '@core/state';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import type { DatosDelTablero } from '../dominio/dashboard-datos';
import { ComparativosComponent } from './comparativos';

const punto = (income: number, expense: number) => ({
  rango: { start: '2026-09-01', end: '2026-09-30' },
  income,
  expense,
  net: income - expense,
  movs: null,
});

function datosDeLaPantalla(cambios: Record<string, unknown> = {}): DatosDelTablero {
  return {
    income: signal(1200),
    expense: signal(600),
    net: signal(600),
    historial: signal([punto(1000, 500), punto(1200, 600)]),
    historialAnual: signal([punto(800, 800)]),
    movements: signal<readonly Movement[]>([]),
    ...cambios,
  } as unknown as DatosDelTablero;
}

function fachadaDePrueba() {
  const store = inject(AppStore);
  const capacidades = inject(CAPABILITIES);
  return {
    i18n: inject(I18nService),
    dinero: (valor: number, moneda?: string) => store.money(valor, moneda),
    permite: (permiso: string) => capacidades.allows(permiso),
  };
}

describe('ComparativosComponent', () => {
  function montar(permisos: string[], datos: DatosDelTablero = datosDeLaPantalla()) {
    window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'https://api.example.test' };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: DashboardFachada, useFactory: fachadaDePrueba },
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test' } },
      ],
    });
    TestBed.inject(AppStore).user.set({ ...USUARIO_DE_PRUEBA, capabilities: permisos });
    const fixture = TestBed.createComponent(ComparativosComponent);
    fixture.componentRef.setInput('datos', datos);
    fixture.detectChanges();
    return { componente: fixture.componentInstance, raiz: fixture.nativeElement as HTMLElement };
  }

  beforeEach(() => TestBed.resetTestingModule());

  it('calcula la variación contra el periodo anterior y contra el año anterior', () => {
    const { componente } = montar([P.dashboard.kpi.ingresos, P.dashboard.kpi.gastos, P.dashboard.kpi.balance]);

    const filas = componente.variaciones();
    expect(filas.map((fila) => fila.clave)).toEqual(['income', 'expense', 'net']);
    expect(filas[0].contraAnio).toBeCloseTo(50);
    expect(filas[1].contraAnio).toBeCloseTo(-25);
  });

  it('solo muestra lo que los permisos permiten', () => {
    const sinPermisos = montar([]);
    expect(sinPermisos.raiz.querySelector('[data-slot=variacion]')).toBeNull();
    expect(sinPermisos.raiz.querySelector('[data-slot=gasto-inusual]')).toBeNull();

    const conPermisos = montar([P.dashboard.kpi.ingresos, P.dashboard.tabla.ver]);
    expect(conPermisos.raiz.querySelector('[data-slot=variacion]')).not.toBeNull();
    expect(conPermisos.raiz.querySelector('[data-slot=gasto-inusual]')).not.toBeNull();
  });

  it('sin base de comparación muestra «sin datos» en vez de inventar un porcentaje', () => {
    const { componente } = montar([P.dashboard.kpi.ingresos], datosDeLaPantalla({ historialAnual: signal([]) }));

    expect(componente.variaciones()[0].contraAnio).toBeNull();
    expect(componente.porcentajeConSigno(null)).toBe('sin datos');
    expect(componente.porcentajeConSigno(12.4)).toBe('+12 %');
    expect(componente.porcentajeConSigno(-3.26)).toBe('-3.3 %');
  });

  it('colorea según si subir es bueno o malo', () => {
    const { componente } = montar([]);

    expect(componente.claseDeVariacion(10, true)).toBe('text-success');
    expect(componente.claseDeVariacion(10, false)).toBe('text-destructive');
    expect(componente.claseDeVariacion(-10, false)).toBe('text-success');
    expect(componente.claseDeVariacion(null, true)).toBe('text-muted-foreground');
  });
});

describe('ComparativosComponent en columnas angostas', () => {
  it('no fuerza dos columnas por ancho de pantalla y no parte los textos de las celdas', () => {
    window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'https://api.example.test' };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: DashboardFachada, useFactory: fachadaDePrueba },
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test' } },
      ],
    });
    TestBed.inject(AppStore).user.set({
      ...USUARIO_DE_PRUEBA,
      capabilities: [P.dashboard.kpi.ingresos, P.dashboard.tabla.ver],
    });
    const fixture = TestBed.createComponent(ComparativosComponent);
    fixture.componentRef.setInput('datos', datosDeLaPantalla());
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.className).not.toContain('md:grid-cols-2');
    expect(raiz.className).toContain('minmax');
    raiz.querySelectorAll('tbody td').forEach((celda) => {
      expect(celda.className).toContain('whitespace-nowrap');
    });
  });
});
