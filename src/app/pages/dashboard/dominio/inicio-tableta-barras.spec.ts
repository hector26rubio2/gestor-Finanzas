import { describe, expect, it } from 'vitest';
import { barrasDeIndicadores } from './inicio-tableta-barras';

describe('barrasDeIndicadores', () => {
  it('escala ingresos, gastos y neto contra la cifra mayor', () => {
    expect(barrasDeIndicadores({ ingresos: 1000, gastos: 500, neto: 500, tasaDeAhorro: 50 })).toEqual({
      ingresos: 100,
      gastos: 50,
      neto: 50,
      ahorro: 50,
    });
  });

  it('un neto negativo se mide en valor absoluto', () => {
    expect(barrasDeIndicadores({ ingresos: 200, gastos: 400, neto: -200, tasaDeAhorro: -100 })).toEqual({
      ingresos: 50,
      gastos: 100,
      neto: 50,
      ahorro: 0,
    });
  });

  it('sin movimiento todas las barras quedan en cero', () => {
    expect(barrasDeIndicadores({ ingresos: 0, gastos: 0, neto: 0, tasaDeAhorro: null })).toEqual({
      ingresos: 0,
      gastos: 0,
      neto: 0,
      ahorro: 0,
    });
  });

  it('la tasa de ahorro se acota entre 0 y 100', () => {
    expect(barrasDeIndicadores({ ingresos: 1, gastos: 0, neto: 1, tasaDeAhorro: 140 }).ahorro).toBe(100);
  });
});
