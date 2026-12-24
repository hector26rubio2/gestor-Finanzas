import type { Account, Movement } from '@core/state';

const ORDEN_DE_TIPOS: readonly Account['type'][] = ['checking', 'savings', 'cash', 'wallet', 'other', 'credit'];

export interface GrupoDeCuentas<T extends Pick<Account, 'type'>> {
  readonly tipo: Account['type'];
  readonly cuentas: readonly T[];
  readonly subtotales: readonly { readonly moneda: string; readonly total: number }[];
}

export function agruparCuentasPorTipo<T extends Pick<Account, 'type' | 'currency'>>(
  cuentas: readonly T[],
  saldoDe: (cuenta: T) => number,
): GrupoDeCuentas<T>[] {
  return ORDEN_DE_TIPOS.map((tipo) => {
    const delTipo = cuentas.filter((cuenta) => cuenta.type === tipo);
    const totales = new Map<string, number>();
    for (const cuenta of delTipo) totales.set(cuenta.currency, (totales.get(cuenta.currency) ?? 0) + saldoDe(cuenta));
    return { tipo, cuentas: delTipo, subtotales: [...totales].map(([moneda, total]) => ({ moneda, total })) };
  }).filter((grupo) => grupo.cuentas.length > 0);
}

export interface PuntoDeSaldo {
  readonly fecha: string;
  readonly saldo: number;
}

export function serieDeSaldo(
  saldoActual: number,
  movimientos: readonly Pick<Movement, 'date' | 'amount'>[],
  maximoDePuntos = 30,
): PuntoDeSaldo[] {
  const porDia = new Map<string, number>();
  for (const movimiento of movimientos) {
    const dia = movimiento.date.slice(0, 10);
    porDia.set(dia, (porDia.get(dia) ?? 0) + movimiento.amount);
  }
  const dias = [...porDia.keys()].sort((a, b) => b.localeCompare(a));
  const puntos: PuntoDeSaldo[] = [];
  let saldo = saldoActual;
  for (const dia of dias) {
    puntos.push({ fecha: dia, saldo });
    saldo -= porDia.get(dia) ?? 0;
  }
  return puntos.slice(0, maximoDePuntos).reverse();
}

export function idVigenteDeCuenta(ids: readonly string[], actual: string | null): string | null {
  return actual !== null && ids.includes(actual) ? actual : (ids[0] ?? null);
}

export function serieDeSaldoDeCuenta(
  saldoActual: number,
  cuentaId: string,
  movimientos: readonly Pick<Movement, 'accountId' | 'date' | 'amount'>[],
  maximoDePuntos = 30,
): PuntoDeSaldo[] {
  return serieDeSaldo(
    saldoActual,
    movimientos.filter((movimiento) => movimiento.accountId === cuentaId),
    maximoDePuntos,
  );
}
