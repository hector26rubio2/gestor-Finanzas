import { describe, expect, it } from 'vitest';
import { marcasDeValores } from './marcas-de-eje';

describe('marcas del eje de valores', () => {
  it('reparte 4 marcas desde cero con un paso limpio', () => {
    expect(marcasDeValores(0, 43000)).toEqual({ min: 0, max: 60000, interval: 20000 });
    expect(marcasDeValores(0, 3000000)).toEqual({ min: 0, max: 3000000, interval: 1000000 });
    expect(marcasDeValores(0, 700)).toEqual({ min: 0, max: 750, interval: 250 });
  });

  it('el máximo cubre siempre el mayor valor', () => {
    [1, 7, 99, 1234, 56789, 2_450_000].forEach((valor) => {
      expect(marcasDeValores(0, valor)!.max).toBeGreaterThanOrEqual(valor);
    });
  });

  it('con saldos negativos o sin datos no fuerza las marcas', () => {
    expect(marcasDeValores(-10, 100)).toBeNull();
    expect(marcasDeValores(0, 0)).toBeNull();
  });
});
