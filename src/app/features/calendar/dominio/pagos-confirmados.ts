import { addDaysToIso } from '@core/utils/dates';

export interface VencimientoConImporte {
  readonly id: string;
  readonly venceEl: string;
  readonly moneda: string;
  readonly importeMenor: number | null;
}

export interface AplicacionConfirmada {
  readonly vencimientoId: string;
  readonly movimientoId: string;
  readonly pagadoEl: string;
  readonly moneda: string;
  readonly importeMenor: number;
  readonly confirmada: boolean;
  readonly anulada?: boolean;
}

export type EstadoRealDePago = 'pendiente' | 'vencido' | 'parcial' | 'pagado' | 'pagado-con-demora' | 'sin-confirmar';

export function resumirPago(
  vencimiento: VencimientoConImporte,
  aplicaciones: readonly AplicacionConfirmada[],
  hoy: string,
) {
  const pagos = [
    ...new Map(
      aplicaciones
        .filter(
          (pago) =>
            pago.vencimientoId === vencimiento.id &&
            pago.confirmada &&
            !pago.anulada &&
            pago.pagadoEl <= hoy &&
            pago.moneda === vencimiento.moneda &&
            Number.isSafeInteger(pago.importeMenor) &&
            pago.importeMenor > 0,
        )
        .map((pago) => [pago.movimientoId, pago]),
    ).values(),
  ].sort((a, b) => a.pagadoEl.localeCompare(b.pagadoEl));

  let importePagado = 0;
  let cubiertoEl: string | null = null;
  const esperado = vencimiento.importeMenor;
  for (const pago of pagos) {
    importePagado += pago.importeMenor;
    if (esperado !== null && importePagado >= esperado) cubiertoEl ??= pago.pagadoEl;
  }
  const saldo = esperado === null ? null : Math.max(0, esperado - importePagado);
  const vencido = hoy > vencimiento.venceEl;
  let estado: EstadoRealDePago;
  if (saldo === null) estado = 'sin-confirmar';
  else if (cubiertoEl) estado = cubiertoEl > vencimiento.venceEl ? 'pagado-con-demora' : 'pagado';
  else if (importePagado > 0) estado = 'parcial';
  else estado = vencido ? 'vencido' : 'pendiente';
  return { estado, vencido: vencido && saldo !== null && saldo > 0, cubiertoEl, saldo, pagos };
}

export function correspondeAvisoDePago(
  vencimiento: VencimientoConImporte,
  aplicaciones: readonly AplicacionConfirmada[],
  hoy: string,
  diasAntes: number,
): boolean {
  if (!Number.isInteger(diasAntes) || diasAntes < 0 || diasAntes > 30) return false;
  if (vencimiento.venceEl < hoy || vencimiento.venceEl > addDaysToIso(hoy, diasAntes)) return false;
  const { saldo } = resumirPago(vencimiento, aplicaciones, hoy);
  return saldo !== null && saldo > 0;
}
