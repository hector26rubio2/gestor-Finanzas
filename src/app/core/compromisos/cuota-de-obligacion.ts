import type { ApiObligation } from '@core/api/obligations.api';
import { parseMoney } from '@core/utils/money';
import { cuotaFija, enFraccion } from '@core/utils/tasas';

export const ASIENTO_DE_OBLIGACION = { desembolso: 1, cargo: 2, pago: 4 } as const;
export const OBLIGACION_SALDADA = 2;

export function capitalDeObligacion(obligacion: ApiObligation): number {
  return (obligacion.entries ?? [])
    .filter((a) => a.type === ASIENTO_DE_OBLIGACION.desembolso || a.type === ASIENTO_DE_OBLIGACION.cargo)
    .reduce((total, a) => total + parseMoney(a.principalDelta), 0);
}

export function abonosDeObligacion(obligacion: ApiObligation) {
  return (obligacion.entries ?? []).filter((a) => a.type === ASIENTO_DE_OBLIGACION.pago);
}

/** Compara el capital amortizado con el capital exigible de cada cuota, sin contar intereses como capital. */
export function cuotasCubiertas(obligacion: ApiObligation): number {
  const meses = obligacion.terms?.termMonths;
  const capital = capitalDeObligacion(obligacion);
  if (!meses || capital <= 0) return 0;
  if (obligacion.status === OBLIGACION_SALDADA) return meses;
  const pagado = abonosDeObligacion(obligacion).reduce((suma, pago) => suma - parseMoney(pago.principalDelta), 0);
  const tasa = Math.max(0, obligacion.terms?.monthlyRate ?? 0);
  const cuota = cuotaFija(capital, enFraccion(tasa), meses);
  let pendiente = capital;
  for (let numero = 1; numero <= meses; numero++) {
    pendiente = Math.max(0, pendiente * (1 + tasa) - cuota);
    if (capital - pendiente > pagado + 0.005) return numero - 1;
  }
  return meses;
}

export function cuotaDeObligacion(obligacion: ApiObligation): number | null {
  const total = obligacion.terms?.termMonths;
  if (!total) return null;
  const tasa = enFraccion(obligacion.terms?.monthlyRate ?? 0);
  return Math.round(cuotaFija(capitalDeObligacion(obligacion) || parseMoney(obligacion.totalOutstanding), tasa, total));
}
