import { baseCurrency } from '@core/utils/money';

export function compactMoney(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: baseCurrency(),
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}
