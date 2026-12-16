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
  const entradas = obligacion.entries ?? [];
  const revertidos = new Set(entradas.map((a) => a.reversalOf).filter(Boolean));
  return entradas.filter((a) => a.type === ASIENTO_DE_OBLIGACION.pago && !a.reversalOf && !revertidos.has(a.id));
}

/** Compara el capital amortizado con el capital exigible de cada cuota, sin contar intereses como capital. */
export function cuotasCubiertas(obligacion: ApiObligation): number {
  const cronograma = obligacion.terms?.capitalSchedule;
  const meses = cronograma?.plan.remainingPayments ?? obligacion.terms?.termMonths;
  const capital = cronograma ? parseMoney(cronograma.principalAfter) : capitalDeObligacion(obligacion);
  if (!meses || capital <= 0) return 0;
  if (obligacion.status === OBLIGACION_SALDADA) return meses;
  const entradas = obligacion.entries ?? [];
  const indiceDelAbono = cronograma ? entradas.findIndex((a) => a.id === cronograma.entryId) : -1;
  const pagos = abonosDeObligacion(obligacion).filter(
    (pago) =>
      !cronograma || (indiceDelAbono >= 0 ? entradas.indexOf(pago) > indiceDelAbono : pago.date > cronograma.appliedOn),
  );
  const pagado = pagos.reduce((suma, pago) => suma - parseMoney(pago.principalDelta), 0);
  const tasa = Math.max(0, obligacion.terms?.monthlyRate ?? 0);
  const cuota = cronograma ? parseMoney(cronograma.plan.regularPayment) : cuotaFija(capital, enFraccion(tasa), meses);
  let pendiente = capital;
  for (let numero = 1; numero <= meses; numero++) {
    const cuotaDelMes = cronograma && numero === meses ? parseMoney(cronograma.plan.lastPayment) : cuota;
    pendiente = Math.max(0, pendiente * (1 + tasa) - cuotaDelMes);
    if (capital - pendiente > pagado + 0.005) return numero - 1;
  }
  return meses;
}

export function cuotaDeObligacion(obligacion: ApiObligation): number | null {
  const cronograma = obligacion.terms?.capitalSchedule;
  if (cronograma) return cronograma.plan.remainingPayments ? parseMoney(cronograma.plan.regularPayment) : null;
  const total = obligacion.terms?.termMonths;
  if (!total) return null;
  const tasa = enFraccion(obligacion.terms?.monthlyRate ?? 0);
  return Math.round(cuotaFija(capitalDeObligacion(obligacion) || parseMoney(obligacion.totalOutstanding), tasa, total));
}
