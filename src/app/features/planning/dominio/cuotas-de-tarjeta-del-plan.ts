import { CARD_BUCKET } from '@core/api';
import { fraccionMensualDesdeEA } from '@core/utils/tasas';
import type { CompraPendiente } from '@shared/tarjetas';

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
