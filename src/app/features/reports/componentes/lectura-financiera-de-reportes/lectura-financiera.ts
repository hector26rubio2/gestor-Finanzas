import type { ApiBudget, ApiMovement } from '@core/api';
import { fromMinor, toMinor } from '@core/utils/money';
import { CashFlow, EconomicEffect, MovementKind } from '@core/utils/movement-kinds';

export function separarFlujosDelPeriodo(movimientos: readonly ApiMovement[], moneda: string) {
  if (movimientos.some((m) => m.amount.base.currency !== moneda)) return null;

  let entradas = 0;
  let salidas = 0;
  let pagos = 0;
  let desembolsos = 0;
  let aportes = 0;
  let retiros = 0;

  for (const m of movimientos) {
    const importe = toMinor(m.amount.base.amount, moneda);
    const ajuste = m.reversalOf ? -importe : importe;
    const cuenta = !!m.links['account'];
    const interno =
      m.kind === MovementKind.openingBalance ||
      m.kind === MovementKind.transferIn ||
      m.kind === MovementKind.transferOut;

    if (cuenta && !interno && m.flow === CashFlow.inflow) entradas += ajuste;
    if (cuenta && !interno && m.flow === CashFlow.outflow) salidas += ajuste;
    if (
      cuenta &&
      m.flow === CashFlow.outflow &&
      (m.kind === MovementKind.cardPayment || m.kind === MovementKind.loanRepayment)
    )
      pagos += ajuste;
    if (
      cuenta &&
      m.flow === CashFlow.inflow &&
      (m.kind === MovementKind.loanDisbursement || m.kind === MovementKind.cardCashAdvance)
    )
      desembolsos += ajuste;
    if (m.links['position'] && m.kind === MovementKind.investmentContribution) aportes += ajuste;
    if (m.links['position'] && m.kind === MovementKind.investmentWithdrawal) retiros += ajuste;
  }

  const valor = (menor: number) => fromMinor(menor, moneda);
  return {
    entradas: valor(entradas),
    salidas: valor(salidas),
    neto: valor(entradas - salidas),
    pagos: valor(pagos),
    desembolsos: valor(desembolsos),
    aportes: valor(aportes),
    retiros: valor(retiros),
  };
}

export interface FilaGastoPresupuestal {
  readonly id: string;
  readonly fecha: string;
  readonly descripcion: string | null;
  readonly importe: number;
  readonly esReverso: boolean;
}

/** La API aplica el reverso al mes y categoría del gasto original. Devuelve filas solo si explican su acumulado. */
export function conciliarGastoPresupuestal(
  presupuesto: ApiBudget,
  mes: string,
  movimientos: readonly ApiMovement[],
): readonly FilaGastoPresupuestal[] | null {
  const gastoApi = presupuesto.usage.usage;
  const originales = movimientos.filter(
    (m) =>
      !m.reversalOf &&
      m.date.slice(0, 7) === mes &&
      m.effect === EconomicEffect.expense &&
      m.links['category'] === presupuesto.category.id,
  );
  const ids = new Set(originales.map((m) => m.id));
  const reversos = movimientos.filter((m) => m.reversalOf && ids.has(m.reversalOf));
  const filas = [...originales, ...reversos];
  if (filas.some((m) => m.amount.base.currency !== gastoApi.currency)) return null;

  let suma = 0;
  const detalle = filas.map((m) => {
    const propio =
      toMinor(m.amount.base.amount, gastoApi.currency) - toMinor(m.othersShare?.amount ?? '0', gastoApi.currency);
    const importe = propio * (m.reversalOf ? -1 : 1);
    suma += importe;
    return {
      id: m.id,
      fecha: m.date,
      descripcion: m.description,
      importe: fromMinor(importe, gastoApi.currency),
      esReverso: !!m.reversalOf,
    };
  });
  return suma === toMinor(gastoApi.amount, gastoApi.currency)
    ? detalle.sort((a, b) => b.fecha.localeCompare(a.fecha))
    : null;
}
