import { baseCurrency } from '@core/utils/money';

export function compactMoney(value: number, locale: string): string {
  const sinFraccion = Math.abs(value) < 1 ? 0 : value;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: baseCurrency(),
    currencyDisplay: 'symbol',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(sinFraccion);
}
