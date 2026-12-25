import { CARD_BUCKET, PRIORIDAD_EN_DOLARES, PRIORIDAD_EN_PESOS, completarPrioridad } from '@core/api';
import type { Account, Movement } from '@core/state';
import { isForeignCurrency } from '@core/utils';
import { fraccionMensualDesdeEA } from '@core/utils/tasas';
import { comprasPendientes, ordenDeAbono, type CompraPendiente } from '@shared/tarjetas';

export function cuotasSegunMovimientos(
  tarjeta: Account,
  movimientos: readonly Movement[],
  hoy: string,
  deuda: number,
  meses: number,
): number[] | null {
  if (tarjeta.dualCurrency) return null;
  const esDivisa = isForeignCurrency(tarjeta.currency);
  const prioridad = completarPrioridad(
    esDivisa ? tarjeta.foreignPaymentPriority : tarjeta.paymentPriority,
    esDivisa ? PRIORIDAD_EN_DOLARES : PRIORIDAD_EN_PESOS,
  );
  const deTarjeta = movimientos.filter(
    (m) => m.accountId === tarjeta.id && m.date <= hoy && !m.loanRole && !m.obligationId && !m.anulado,
  );
  if (deTarjeta.some((m) => m.originalCurrency && m.originalCurrency !== tarjeta.currency)) return null;
  const compras = comprasPendientes(
    deTarjeta,
    ordenDeAbono(prioridad, tarjeta.applyPaymentPriority !== false),
    'confirmado',
  );
  const pendiente = compras.reduce((total, compra) => total + compra.pendiente, 0);
  if (Math.abs(pendiente - deuda) > 1) return null;
  return cuotasDeComprasVigentes(compras, tarjeta.annualRate, meses);
}

export function cuotasDeComprasVigentes(
  compras: readonly CompraPendiente[],
  tasaDeTarjeta: number | undefined,
  meses: number,
): number[] {
  return Array.from(
    { length: meses },
    (_, i) =>
      compras.reduce((centavos, compra) => {
        const saldo = Math.max(0, compra.pendiente - i * compra.cuotaDelMes);
        const cuota = Math.min(saldo, compra.cuotaDelMes);
        const porDefecto =
          compra.concepto === CARD_BUCKET.zeroRatePurchases ||
          compra.concepto === CARD_BUCKET.singleInstallmentPurchases
            ? 0
            : tasaDeTarjeta;
        const anual = compra.tasaAnual ?? porDefecto;
        const interes =
          anual !== undefined && Number.isFinite(anual) && anual >= 0
            ? Math.round(saldo * fraccionMensualDesdeEA(anual) * 100)
            : 0;
        return centavos + Math.round(cuota * 100) + interes;
      }, 0) / 100,
  );
}
