import { afterEach, describe, expect, it } from 'vitest';
import { BASE_CURRENCY, baseCurrency } from '@core/utils/money';
import { compactMoney } from './chart-math';

const plano = (texto: string) => texto.replace(/\s/g, ' ');

describe('compactMoney', () => {
  afterEach(() => baseCurrency.set(BASE_CURRENCY));

  it('con COP muestra el símbolo de peso', () => {
    const texto = plano(compactMoney(40000, 'es-CO'));
    expect(texto).toContain('$');
  });

  it('con USD usa el prefijo que lo distingue en cada idioma', () => {
    baseCurrency.set('USD');
    expect(plano(compactMoney(14_000_000, 'es-CO'))).toContain('US$');
  });

  it('nunca muestra decimales de peso por debajo de uno', () => {
    expect(plano(compactMoney(0.8, 'es-CO'))).toBe(plano(compactMoney(0, 'es-CO')));
    expect(plano(compactMoney(0.4, 'es-CO'))).not.toMatch(/[.,]\d/);
    expect(plano(compactMoney(-0.2, 'es-CO'))).not.toContain('-');
  });

  it('COP y USD se distinguen', () => {
    const cop = compactMoney(1500, 'es-CO');
    baseCurrency.set('USD');
    expect(compactMoney(1500, 'es-CO')).not.toBe(cop);
  });
});
