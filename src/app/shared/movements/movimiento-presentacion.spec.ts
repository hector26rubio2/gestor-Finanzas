import { describe, expect, it } from 'vitest';
import { movimiento } from '../../features/movements/montaje-de-prueba';
import {
  claseDeMovimiento,
  colorDeImporte,
  netoDelDia,
  tipoDeMovimiento,
  presentacionDeClase,
  subtituloDeMovimiento,
} from './movimiento-presentacion';

describe('presentación de movimientos', () => {
  it('clasifica por tipo y da un ícono distinto a cada clase', () => {
    const clases = [
      claseDeMovimiento(movimiento('a', { kind: 'income', amount: 10 })),
      claseDeMovimiento(movimiento('b', {})),
      claseDeMovimiento(movimiento('c', { movementSubtype: 'transfer' })),
      claseDeMovimiento(movimiento('d', { kind: 'payment' })),
      claseDeMovimiento(movimiento('e', { loanRole: 'lent' })),
    ];
    expect(clases).toEqual(['ingreso', 'gasto', 'transferencia', 'pago', 'prestamo']);
    expect(new Set(clases.map((clase) => presentacionDeClase(clase).icono)).size).toBe(5);
  });

  it('el subtítulo une categoría y cuenta y omite la categoría desconocida', () => {
    const base = movimiento('a', { person: 'Ana' });
    expect(subtituloDeMovimiento(base, 'Nequi', true)).toBe('Mercado · Nequi · Ana');
    expect(subtituloDeMovimiento({ ...base, category: 'Sin categoría' }, 'Nequi', false)).toBe('Nequi · Ana');
  });

  it('el neto del día suma ingresos, resta gastos e ignora neutros', () => {
    const dia = [
      movimiento('a', { kind: 'income', amount: 500 }),
      movimiento('b', { amount: -200 }),
      movimiento('c', { movementSubtype: 'transfer', amount: -900 }),
    ];
    expect(netoDelDia(dia)).toBe(300);
  });

  it('un movimiento positivo sin efecto de entrada cuenta como ingreso y solo la transferencia es neutra', () => {
    const positivo = movimiento('a', { kind: 'payment', amount: 20000 });
    expect(tipoDeMovimiento(positivo)).toBe('ingreso');
    expect(tipoDeMovimiento(movimiento('b', { movementSubtype: 'transfer', amount: 20000 }))).toBe('neutro');
    expect(netoDelDia([positivo, movimiento('c', { kind: 'payment', amount: 15000 })])).toBe(35000);
  });
});

describe('color del importe', () => {
  it('rojo para gasto, verde para ingreso y neutro para transferencia', () => {
    expect(colorDeImporte('gasto')).toBe('text-destructive');
    expect(colorDeImporte('ingreso')).toBe('text-success');
    expect(colorDeImporte('neutro')).toBe('text-foreground');
  });
});
