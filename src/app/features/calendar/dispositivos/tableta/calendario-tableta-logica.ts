import type { Movement } from '@core/state';

export interface ResumenDelDia {
  readonly ingresos: number;
  readonly gastos: number;
  readonly neto: number;
  readonly cantidad: number;
}

export function resumenDelDia(movimientos: readonly Pick<Movement, 'amount'>[]): ResumenDelDia {
  let ingresos = 0;
  let gastos = 0;
  for (const movimiento of movimientos) {
    if (movimiento.amount > 0) ingresos += movimiento.amount;
    else gastos += -movimiento.amount;
  }
  return { ingresos, gastos, neto: ingresos - gastos, cantidad: movimientos.length };
}

export function sinSemanasAjenas<T extends { current: boolean }>(dias: readonly T[], porSemana = 7): T[] {
  let fin = dias.length;
  while (fin > porSemana && !dias.slice(fin - porSemana, fin).some((dia) => dia.current)) fin -= porSemana;
  return dias.slice(0, fin);
}

export function cifraDeCelda(valor: number): string {
  const magnitud = Math.abs(valor);
  if (magnitud >= 1_000_000) return `${Math.round(magnitud / 100_000) / 10} M`;
  if (magnitud >= 1_000) return `${Math.round(magnitud / 1_000)} k`;
  return `${Math.round(magnitud)}`;
}
