import { signal } from '@angular/core';

export const BASE_CURRENCY = 'COP';

export const baseCurrency = signal(BASE_CURRENCY);

export interface CurrencyOption {
  readonly code: string;
  readonly minorUnits: number;
}

export const LOCAL_CURRENCIES: readonly CurrencyOption[] = [
  { code: 'COP', minorUnits: 0 },
  { code: 'USD', minorUnits: 2 },
  { code: 'EUR', minorUnits: 2 },
];

const DECIMALS_BY_CURRENCY: Readonly<Record<string, number>> = { COP: 0, USD: 2, EUR: 2 };

export const currencyCatalog = signal<readonly CurrencyOption[]>(LOCAL_CURRENCIES);

export function setCurrencyCatalog(currencies: readonly CurrencyOption[]): void {
  const validas = currencies
    .map((currency) => ({ code: currency.code.trim().toUpperCase(), minorUnits: currency.minorUnits }))
    .filter(
      (currency) => currency.code.length === 3 && Number.isInteger(currency.minorUnits) && currency.minorUnits >= 0,
    );
  if (validas.length === 0) return;
  currencyCatalog.set(validas);
}

const DECIMAL_PATTERN = /^[+-]?\d+(?:\.\d+)?$/;

export interface MoneyLike {
  readonly amount: string;
  readonly currency: string;
}

export function decimalsFor(currency: string | null | undefined): number {
  const codigo = (currency ?? '').trim().toUpperCase() || baseCurrency().trim().toUpperCase();
  const publicada = currencyCatalog().find((option) => option.code === codigo);
  if (publicada) return publicada.minorUnits;
  if (DECIMALS_BY_CURRENCY[codigo] !== undefined) return DECIMALS_BY_CURRENCY[codigo];
  return 2;
}

export function toMinor(amount: string | null | undefined, currency: string = baseCurrency()): number {
  if (amount === null || amount === undefined) return 0;
  const text = amount.trim();
  if (text.length === 0) return 0;
  if (!DECIMAL_PATTERN.test(text)) {
    throw new TypeError(`Importe no decimal recibido de la API: ${JSON.stringify(amount)}`);
  }

  const negative = text.startsWith('-');
  const unsigned = text.replace(/^[+-]/, '');
  const [whole, fraction = ''] = unsigned.split('.');
  const decimals = decimalsFor(currency);

  const kept = fraction.slice(0, decimals).padEnd(decimals, '0');
  const nextDigit = fraction.charCodeAt(decimals) - 48;
  const base = Number(whole) * 10 ** decimals + Number(kept || '0');
  const rounded = nextDigit >= 5 ? base + 1 : base;
  return negative ? -rounded : rounded;
}

export function fromMinor(minor: number, currency: string = baseCurrency()): number {
  const decimals = decimalsFor(currency);
  return decimals === 0 ? minor : minor / 10 ** decimals;
}

function minorOf(value: number, currency: string = baseCurrency()): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 10 ** decimalsFor(currency));
}

export function parseAmount(amount: string | null | undefined, currency: string = baseCurrency()): number {
  return fromMinor(toMinor(amount, currency), currency);
}

export function parseMoney(money: MoneyLike | null | undefined): number {
  if (!money) return 0;
  return parseAmount(money.amount, money.currency);
}

export function parseRate(rate: string | null | undefined): number {
  if (rate === null || rate === undefined || rate.trim().length === 0) return 0;
  const text = rate.trim();
  if (!DECIMAL_PATTERN.test(text)) {
    throw new TypeError(`Tasa no decimal recibida de la API: ${JSON.stringify(rate)}`);
  }
  return Number(text);
}

const DECIMALES_MAXIMOS_DE_TASA = 12;

export function textoDeTasa(numero: number, exacta?: string): string {
  if (exacta !== undefined && Number(exacta) === numero) return exacta;
  const texto = String(numero);
  return texto.includes('e') ? numero.toFixed(DECIMALES_MAXIMOS_DE_TASA) : texto;
}

/** Equivalencia exacta (redondeo al minor unit, AwayFromZero para importes positivos). */
export function importeEnBaseMenor(
  monto: number,
  moneda: string,
  base: string,
  tasa?: number | null,
  tasaExacta?: string,
): bigint | null {
  if (!Number.isFinite(monto) || monto <= 0) return null;
  const identidad = moneda === base;
  if (!identidad && (!(tasa! > 0) || !Number.isFinite(tasa))) return null;
  const decimal = (texto: string): { valor: bigint; escala: number } | null => {
    const match = /^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(texto);
    if (!match) return null;
    const fraccion = match[2] ?? '';
    const exponente = Number(match[3] ?? 0);
    if (!Number.isInteger(exponente) || Math.abs(exponente) > 40) return null;
    let escala = fraccion.length - exponente;
    let valor = BigInt(match[1] + fraccion);
    if (escala < 0) {
      valor *= 10n ** BigInt(-escala);
      escala = 0;
    }
    while (escala > 0 && valor % 10n === 0n) {
      valor /= 10n;
      escala--;
    }
    return { valor, escala };
  };
  const importe = decimal(String(monto));
  const cambio = decimal(identidad ? '1' : textoDeTasa(tasa!, tasaExacta));
  if (
    !importe ||
    !cambio ||
    importe.escala > decimalsFor(moneda) ||
    cambio.escala > 12 ||
    importe.valor <= 0n ||
    cambio.valor <= 0n
  )
    return null;
  const producto = importe.valor * cambio.valor;
  const diferencia = importe.escala + cambio.escala - decimalsFor(base);
  if (diferencia <= 0) return producto * 10n ** BigInt(-diferencia);
  const divisor = 10n ** BigInt(diferencia);
  return producto / divisor + ((producto % divisor) * 2n >= divisor ? 1n : 0n);
}

export function sumAmounts(values: Iterable<number>, currency: string = baseCurrency()): number {
  let total = 0;
  for (const value of values) total += minorOf(value, currency);
  return fromMinor(total, currency);
}

export function sumBy<T>(items: Iterable<T>, selector: (item: T) => number, currency: string = baseCurrency()): number {
  let total = 0;
  for (const item of items) total += minorOf(selector(item), currency);
  return fromMinor(total, currency);
}

export function returnRate(value: number, cost: number): number | null {
  if (!Number.isFinite(value) || !Number.isFinite(cost) || cost === 0) return null;
  return (value / cost - 1) * 100;
}

export function formatReturnRate(value: number, cost: number): string {
  const tasa = returnRate(value, cost);
  return tasa === null ? '—' : `${tasa.toFixed(1)} %`;
}

export function isForeignCurrency(currency: string | null | undefined): boolean {
  const code = (currency ?? '').trim().toUpperCase();
  return code !== '' && code !== baseCurrency().trim().toUpperCase();
}

export function opcionesDeMoneda(
  traducir: (clave: string) => string,
): readonly { readonly value: string; readonly label: string }[] {
  const base = baseCurrency().trim().toUpperCase();
  return [base, ...['COP', 'USD'].filter((codigo) => codigo !== base)].map((codigo) => {
    const clave = `form.currency.${codigo.toLowerCase()}`;
    const etiqueta = traducir(clave);
    return { value: codigo, label: etiqueta === clave ? codigo : etiqueta };
  });
}

export function formatAmount(value: number, currency: string, locale: string): string {
  const decimals = decimalsFor(currency);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatNumber(value: number, currency: string, locale: string): string {
  const decimals = decimalsFor(currency);
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatDecimal(value: number, locale: string, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits }).format(Number.isFinite(value) ? value : 0);
}
