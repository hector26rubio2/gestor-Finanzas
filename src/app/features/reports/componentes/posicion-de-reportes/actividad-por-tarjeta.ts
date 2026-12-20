import type { ApiMovement } from '@core/api/ledger.api';
import { fromMinor, toMinor } from '@core/utils/money';
import { CashFlow, MovementKind } from '@core/utils/movement-kinds';
import type { Rango } from '@shared/historia';

interface ActividadDeTarjeta {
  compras: number;
  pagos: number;
}

export function actividadPorTarjeta(
  movimientos: readonly ApiMovement[],
  rango: Rango,
  monedaBase: string,
): ReadonlyMap<string, ActividadDeTarjeta | null> {
  const actividad = new Map<string, ActividadDeTarjeta | null>();
  const registrados = new Set<string>();
  for (const movimiento of movimientos) {
    const tarjeta = movimiento.links['card'];
    const fecha = movimiento.date.slice(0, 10);
    if (
      !tarjeta ||
      (movimiento.kind !== MovementKind.cardPurchase && movimiento.kind !== MovementKind.cardPayment) ||
      fecha < rango.start ||
      fecha > rango.end ||
      registrados.has(movimiento.id)
    ) {
      continue;
    }
    registrados.add(movimiento.id);
    const actual = actividad.get(tarjeta);
    if (actual === null) continue;
    const monto = importeMenor(movimiento, monedaBase);
    if (monto === null) {
      actividad.set(tarjeta, null);
      continue;
    }
    // El reverso mantiene el tipo contable y se resta en su propia fecha de registro.
    const neto = Math.abs(monto) * (movimiento.reversalOf ? -1 : 1);
    const total = actual ?? { compras: 0, pagos: 0 };
    if (movimiento.kind === MovementKind.cardPurchase) total.compras += neto;
    else total.pagos += neto;
    actividad.set(tarjeta, total);
  }
  return new Map(
    [...actividad].map(([id, monto]) => [
      id,
      monto === null
        ? null
        : { compras: fromMinor(monto.compras, monedaBase), pagos: fromMinor(monto.pagos, monedaBase) },
    ]),
  );
}

function importeMenor(movimiento: ApiMovement, monedaBase: string): number | null {
  if (movimiento.amount.base.currency !== monedaBase) return null;
  try {
    return Math.abs(toMinor(movimiento.amount.base.amount, monedaBase));
  } catch {
    return null;
  }
}

export function pagosDePrestamosDelPeriodo(
  movimientos: readonly ApiMovement[],
  rango: Rango,
  monedaBase: string,
): number | null {
  const registrados = new Set<string>();
  let total = 0;
  for (const movimiento of movimientos) {
    const fecha = movimiento.date.slice(0, 10);
    if (
      movimiento.kind !== MovementKind.loanRepayment ||
      movimiento.flow !== CashFlow.outflow ||
      !movimiento.links['account'] ||
      fecha < rango.start ||
      fecha > rango.end ||
      registrados.has(movimiento.id)
    ) {
      continue;
    }
    registrados.add(movimiento.id);
    const monto = importeMenor(movimiento, monedaBase);
    if (monto === null) return null;
    total += monto * (movimiento.reversalOf ? -1 : 1);
  }
  return fromMinor(total, monedaBase);
}
