import { describe, expect, it } from 'vitest';
import type { Movement } from '@core/state';
import { cifraDeCelda, proximosDias, resumenDelDia, sinSemanasAjenas } from './calendario-tableta-logica';

function movimiento(parcial: Partial<Movement>): Movement {
  return {
    id: 'm',
    date: '2026-01-01',
    description: 'x',
    accountId: 'a',
    category: 'c',
    kind: 'expense',
    amount: -10,
    status: 'confirmed',
    ...parcial,
  };
}

describe('resumenDelDia', () => {
  it('separa ingresos y gastos y calcula el neto', () => {
    expect(
      resumenDelDia([
        movimiento({ kind: 'income', amount: 100 }),
        movimiento({ amount: -30 }),
        movimiento({ amount: -20 }),
      ]),
    ).toEqual({ ingresos: 100, gastos: 50, neto: 50, cantidad: 3 });
  });

  it('un día vacío no tiene importes', () => {
    expect(resumenDelDia([])).toEqual({ ingresos: 0, gastos: 0, neto: 0, cantidad: 0 });
  });

  it('las transferencias y los pagos de tarjeta no cuentan como ingreso ni gasto', () => {
    expect(
      resumenDelDia([
        movimiento({ kind: 'income', amount: 100 }),
        movimiento({ kind: 'expense', movementSubtype: 'transfer', amount: -500 }),
        movimiento({ kind: 'income', movementSubtype: 'transfer', amount: 500 }),
        movimiento({ kind: 'payment', amount: -80 }),
      ]),
    ).toEqual({ ingresos: 100, gastos: 0, neto: 100, cantidad: 4 });
  });
});

describe('sinSemanasAjenas', () => {
  it('descarta las semanas que no tocan el mes visible', () => {
    const dias = Array.from({ length: 42 }, (_, indice) => ({ current: indice >= 3 && indice < 33 }));
    expect(sinSemanasAjenas(dias)).toHaveLength(35);
  });
});

describe('cifraDeCelda', () => {
  it.each([
    [950, '950'],
    [34_200, '34 k'],
    [1_250_000, '1.3 M'],
    [-5_000, '5 k'],
  ])('%i se muestra como %s', (valor, esperado) => {
    expect(cifraDeCelda(valor)).toBe(esperado);
  });
});

describe('proximosDias', () => {
  it('lista siete días desde hoy con sus importes y marcas', () => {
    const dias = proximosDias('2026-12-30', 3, (iso) => ({
      ingresos: iso === '2026-12-31' ? 100 : 0,
      gastos: 0,
      marcas: [],
    }));
    expect(dias.map((dia) => dia.iso)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
    expect(dias[1].ingresos).toBe(100);
  });
});
