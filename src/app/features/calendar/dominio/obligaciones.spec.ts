import { describe, expect, it } from 'vitest';
import type { Movement } from '@core/state';
import { conteoDeMovimientos, estadoDeObligacion, puntosDelDia, puntosMovilesDelDia } from './obligaciones';

describe('estadoDeObligacion', () => {
  it('una fecha pasada es vencida', () => {
    expect(estadoDeObligacion('2026-09-01', '2026-09-10', 'tarjeta')).toBe('vencida');
    expect(estadoDeObligacion('2026-09-01', '2026-09-10', 'recurrente')).toBe('vencida');
  });

  it('hoy y los siguientes días de la tarjeta están pendientes', () => {
    expect(estadoDeObligacion('2026-09-10', '2026-09-10', 'tarjeta')).toBe('pendiente');
    expect(estadoDeObligacion('2026-09-20', '2026-09-10', 'tarjeta')).toBe('pendiente');
  });

  it('un recurrente futuro está programado y el de hoy pendiente', () => {
    expect(estadoDeObligacion('2026-09-20', '2026-09-10', 'recurrente')).toBe('programado');
    expect(estadoDeObligacion('2026-09-10', '2026-09-10', 'recurrente')).toBe('pendiente');
  });

  it('un movimiento futuro está programado', () => {
    expect(estadoDeObligacion('2026-09-20', '2026-09-10', 'movimiento')).toBe('programado');
  });
});

describe('puntosDelDia', () => {
  it('devuelve sin puntos cuando no hay nada', () => {
    expect(puntosDelDia({ ingresos: 0, gastos: 0, tarjetas: 0, previstos: 0 })).toEqual([]);
  });

  it('un punto por tipo presente, en orden fijo', () => {
    expect(puntosDelDia({ ingresos: 2, gastos: 1, tarjetas: 1, previstos: 1 })).toEqual([
      'ingreso',
      'gasto',
      'tarjeta',
      'previsto',
    ]);
  });

  it('omite los tipos ausentes', () => {
    expect(puntosDelDia({ ingresos: 0, gastos: 3, tarjetas: 0, previstos: 0 })).toEqual(['gasto']);
  });
});

describe('puntosMovilesDelDia', () => {
  it('sin movimientos ni vencimientos no hay puntos', () => {
    expect(puntosMovilesDelDia({ movimientos: 0, vencimientos: 0 })).toEqual([]);
  });

  it('los movimientos dan un solo punto de movimiento aunque sean varios', () => {
    expect(puntosMovilesDelDia({ movimientos: 4, vencimientos: 0 })).toEqual(['movimiento']);
  });

  it('los vencimientos dan un solo punto de vencimiento', () => {
    expect(puntosMovilesDelDia({ movimientos: 0, vencimientos: 2 })).toEqual(['vencimiento']);
  });

  it('un día con ambos muestra como máximo dos puntos, movimiento primero', () => {
    expect(puntosMovilesDelDia({ movimientos: 1, vencimientos: 3 })).toEqual(['movimiento', 'vencimiento']);
  });
});

describe('conteoDeMovimientos', () => {
  const base: Movement = {
    id: 'm',
    date: '2026-01-01',
    description: 'x',
    accountId: 'a',
    category: 'c',
    kind: 'expense',
    amount: -10,
    status: 'confirmed',
  };

  it('cuenta por efecto: transferencias y pagos de tarjeta no son ingreso ni gasto', () => {
    expect(
      conteoDeMovimientos([
        { ...base, kind: 'income', amount: 100 },
        { ...base, amount: -20 },
        { ...base, movementSubtype: 'transfer', amount: -50 },
        { ...base, kind: 'income', movementSubtype: 'transfer', amount: 50 },
        { ...base, kind: 'payment', amount: -70 },
      ]),
    ).toEqual({ ingresos: 1, gastos: 1 });
  });
});
