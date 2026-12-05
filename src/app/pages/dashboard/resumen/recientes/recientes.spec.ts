import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { P, RUNTIME_CONFIG } from '@core/session';
import { AppStore } from '@core/state';
import type { Account, Movement } from '@core/state';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import type { TamanoDePantalla } from '@ui/pantalla';
import type { DatosDelTablero } from '../../dashboard-datos';
import { DashboardPeriodo } from '../../periodo/dashboard-periodo';
import { ResumenRecientesComponent, tipoDeImporte } from './recientes';

const cuenta: Account = { id: 'a1', name: 'Cuenta de ahorros', type: 'savings', currency: 'COP', openingBalance: 0 };

const movimiento = (id: string, date: string, cambios: Partial<Movement> = {}): Movement => ({
  id,
  date,
  description: `Mov ${id}`,
  accountId: 'a1',
  category: 'Mercado',
  kind: 'expense',
  amount: -1000,
  status: 'confirmed',
  ...cambios,
});

function montar(permisos: string[], movimientos: Movement[], tamano: TamanoDePantalla = 'expandido') {
  window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'https://api.example.test' };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      pantallaDe(tamano),
      DashboardPeriodo,
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test' } },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: permisos });
  store.data.update((data) => ({ ...data, accounts: [cuenta] }));
  const datos = { movements: signal(movimientos), accountId: signal('all') } as unknown as DatosDelTablero;
  const fixture = TestBed.createComponent(ResumenRecientesComponent);
  fixture.componentRef.setInput('datos', datos);
  fixture.detectChanges();
  return { fixture, raiz: fixture.nativeElement as HTMLElement, store };
}

const PERMISOS = [P.dashboard.tabla.ver, P.movimientos.ver, P.dashboard.detalle.ver];

describe('movimientos recientes del inicio', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('clasifica el importe según el efecto económico', () => {
    expect(tipoDeImporte(movimiento('a', '2026-01-02'))).toBe('gasto');
    expect(tipoDeImporte(movimiento('b', '2026-01-02', { kind: 'income', amount: 500 }))).toBe('ingreso');
    expect(tipoDeImporte(movimiento('c', '2026-01-02', { kind: 'payment' }))).toBe('neutro');
  });

  it('sin permiso de la tabla no se muestra nada', () => {
    expect(montar([P.movimientos.ver], [movimiento('a', '2026-01-02')]).raiz.querySelector('section')).toBeNull();
  });

  it('en móvil lista las filas agrupadas por día y recorta a cinco', () => {
    const movimientos = Array.from({ length: 8 }, (_, i) =>
      movimiento(String(i), `2026-01-${String(20 - i).padStart(2, '0')}`),
    );
    const { raiz } = montar(PERMISOS, movimientos, 'compacto');
    expect(raiz.querySelectorAll('fin-fila-movimiento')).toHaveLength(5);
    expect(raiz.querySelectorAll('[data-slot=grupo-de-dia]')).toHaveLength(5);
    expect(raiz.querySelector('table')).toBeNull();
    expect(raiz.querySelector('h2')?.textContent).toContain('Movimientos recientes');
  });

  it('en escritorio muestra una tabla con estado y recorta a seis', () => {
    const movimientos = Array.from({ length: 8 }, (_, i) =>
      movimiento(String(i), `2026-01-${String(20 - i).padStart(2, '0')}`, {
        status: i === 0 ? 'pending' : 'confirmed',
      }),
    );
    const { raiz } = montar(PERMISOS, movimientos, 'expandido');
    expect(raiz.querySelectorAll('tbody tr')).toHaveLength(6);
    expect(raiz.querySelector('h2')?.textContent).toContain('Últimos movimientos');
    expect(raiz.querySelector('tbody tr')?.textContent).toContain('Pendiente');
    expect(raiz.querySelectorAll('thead th')).toHaveLength(6);
  });

  it('ordena del más reciente al más antiguo', () => {
    const { raiz } = montar(PERMISOS, [movimiento('viejo', '2026-01-01'), movimiento('nuevo', '2026-01-09')]);
    const filas = [...raiz.querySelectorAll('tbody tr')].map((fila) => fila.textContent ?? '');
    expect(filas[0]).toContain('Mov nuevo');
    expect(filas[1]).toContain('Mov viejo');
  });

  it('abrir una fila pide el detalle del movimiento solo con permiso de detalle', () => {
    const { raiz, store } = montar(PERMISOS, [movimiento('x', '2026-01-02')]);
    const abrir = vi.spyOn(store, 'inspect');
    raiz.querySelector<HTMLButtonElement>('tbody button')!.click();
    expect(abrir).toHaveBeenCalledWith('movement', 'x');
    const sinDetalle = montar([P.dashboard.tabla.ver], [movimiento('x', '2026-01-02')]);
    expect(sinDetalle.raiz.querySelector<HTMLButtonElement>('tbody button')?.disabled).toBe(true);
  });

  it('ver todos solo aparece con permiso de movimientos', () => {
    expect(montar(PERMISOS, [movimiento('x', '2026-01-02')]).raiz.querySelector('a')).not.toBeNull();
    expect(montar([P.dashboard.tabla.ver], [movimiento('x', '2026-01-02')]).raiz.querySelector('a')).toBeNull();
  });

  it('sin movimientos avisa que no hay datos', () => {
    expect(montar(PERMISOS, []).raiz.textContent).toContain('No hay movimientos');
  });
});
