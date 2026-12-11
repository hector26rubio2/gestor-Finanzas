import { afterEach, describe, expect, it } from 'vitest';
import { BASE_CURRENCY, baseCurrency } from '@core/utils/money';
import { compactMoney } from './chart-math';

const plano = (texto: string) => texto.replace(/\s/g, ' ');

describe('compactMoney', () => {
  afterEach(() => baseCurrency.set(BASE_CURRENCY));

  it('con COP muestra el código y no el símbolo ambiguo', () => {
    const texto = plano(compactMoney(40000, 'es-CO'));
    expect(texto).toContain('COP');
    expect(texto).not.toContain('$');
  });

  it('con USD muestra su propio código', () => {
    baseCurrency.set('USD');
    expect(plano(compactMoney(14_000_000, 'en-US'))).toContain('USD');
  });

  it('COP y USD se distinguen', () => {
    const cop = compactMoney(1500, 'es-CO');
    baseCurrency.set('USD');
    expect(compactMoney(1500, 'es-CO')).not.toBe(cop);
  });
});
