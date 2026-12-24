import { describe, expect, it } from 'vitest';
import type { Movement } from '@core/state';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { MovimientosCompactosComponent } from './movimientos-compactos';

const movimiento = (id: string, extra: Partial<Movement> = {}): Movement => ({
  id,
  date: '2026-09-02',
  description: `Movimiento ${id}`,
  accountId: 'cuenta-1',
  category: 'Mercado',
  kind: 'expense',
  amount: -1000,
  status: 'confirmed',
  ...extra,
});

function montar(movimientos: Movement[], maximo?: number, cargando = false) {
  const montado = pruebaRender(MovimientosCompactosComponent, { data: datosDe() });
  montado.fixture.componentRef.setInput('movimientos', movimientos);
  if (maximo) montado.fixture.componentRef.setInput('maximo', maximo);
  montado.fixture.componentRef.setInput('cargando', cargando);
  montado.cambios();
  return { ...montado, raiz: montado.fixture.nativeElement as HTMLElement };
}

describe('movimientos compactos', () => {
  it('muestra como máximo 5 filas por defecto', () => {
    const { raiz } = montar(Array.from({ length: 8 }, (_, i) => movimiento(`m${i}`)));
    expect(raiz.querySelectorAll('[data-slot="fila-clasificada"]').length).toBe(5);
  });

  it('usa la fila compacta con icono cuadrado', () => {
    const { raiz } = montar([movimiento('a')]);
    expect(raiz.querySelector('[data-clase]')?.className).toContain('rounded-xl');
  });

  it('agrupa por día con un rótulo por fecha', () => {
    const { raiz } = montar([
      movimiento('a', { date: '2026-09-02' }),
      movimiento('b', { date: '2026-09-02' }),
      movimiento('c', { date: '2026-09-01' }),
    ]);
    expect(raiz.querySelectorAll('[data-slot="grupo-de-dia"]').length).toBe(2);
    expect(raiz.querySelectorAll('h4').length).toBe(2);
  });

  it('ordena del más reciente al más antiguo antes de recortar', () => {
    const { raiz } = montar(
      [movimiento('viejo', { date: '2026-01-01' }), movimiento('nuevo', { date: '2026-09-02' })],
      1,
    );
    expect(raiz.textContent).toContain('Movimiento nuevo');
    expect(raiz.textContent).not.toContain('Movimiento viejo');
  });

  it('emite el id del movimiento pulsado', () => {
    const { raiz, component } = montar([movimiento('abc')]);
    const abiertos: string[] = [];
    component.abrir.subscribe((id) => abiertos.push(id));
    raiz.querySelector<HTMLButtonElement>('[data-slot="fila-de-movimiento"]')!.click();
    expect(abiertos).toEqual(['abc']);
  });

  it('sin movimientos muestra el estado vacío o de carga', () => {
    expect(montar([]).raiz.textContent).toContain('Todavía no hay movimientos');
    expect(montar([], undefined, true).raiz.textContent).toContain('Cargando movimientos');
  });
  it('conserva el signo de los movimientos neutros con flujo y sin convertirlos en gasto', () => {
    const { raiz } = montar([
      movimiento('sale', { movementSubtype: 'transfer', amount: -1000 }),
      movimiento('entra', { movementSubtype: 'transfer', amount: 1000 }),
    ]);
    const filas = Array.from(raiz.querySelectorAll('[data-slot="fila-clasificada"]'));
    expect(filas[0].querySelector('.tabular-nums [aria-hidden="true"]')?.textContent).toBe('−');
    expect(filas[1].querySelector('.tabular-nums [aria-hidden="true"]')?.textContent).toBe('+');
  });
});
