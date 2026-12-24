import { describe, expect, it } from 'vitest';
import { returnRate } from '@core/utils/money';

describe('rendimiento de una inversion', () => {
  it('calcula la variacion sobre el coste', () => {
    expect(returnRate(110, 100)).toBeCloseTo(10);
    expect(returnRate(80, 100)).toBeCloseTo(-20);
  });

  it('sin coste no hay porcentaje que dar', () => {
    expect(returnRate(100, 0)).toBeNull();
  });

  it('la cartera vacia no rinde «NaN %»', () => {
    expect(returnRate(0, 0)).toBeNull();
  });

  it('un valor absurdo no se convierte en porcentaje', () => {
    expect(returnRate(Number.NaN, 100)).toBeNull();
    expect(returnRate(100, Number.POSITIVE_INFINITY)).toBeNull();
  });
});
