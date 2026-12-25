import type { ApiObligation } from '@core/api/obligations.api';
import { parseMoney } from '@core/utils/money';
import { cuotaFija, enFraccion, fraccionMensualDesdeEA } from '@core/utils/tasas';

export const ASIENTO_DE_OBLIGACION = { desembolso: 1, cargo: 2, pago: 4 } as const;
export const OBLIGACION_SALDADA = 2;
const POLITICA_DE_TASA_FIJA = 1;
const PERIODO_ANUAL = 1;

export function tasaMensualDeObligacion(obligacion: ApiObligation): number | null {
  const mensual = obligacion.terms?.monthlyRate;
  if (mensual != null) return mensual;
  const politica = obligacion.interestPolicies?.at(-1)?.policy;
  if (politica?.kind !== POLITICA_DE_TASA_FIJA || politica.period !== PERIODO_ANUAL) return null;
  return fraccionMensualDesdeEA(Number(politica.rate.rate) * 100);
}

export function obligacionSaldada(obligacion: ApiObligation): boolean {
  return obligacion.status === OBLIGACION_SALDADA || parseMoney(obligacion.totalOutstanding) <= 0;
}

export function obligacionReversada(obligacion: ApiObligation): boolean {
  const entradas = obligacion.entries ?? [];
  const revertidos = new Set(entradas.map((a) => a.reversalOf).filter(Boolean));
  const origen = entradas.filter(
    (a) => !a.reversalOf && (a.type === ASIENTO_DE_OBLIGACION.desembolso || a.type === ASIENTO_DE_OBLIGACION.cargo),
  );
  return origen.length > 0 && origen.every((a) => !!a.reversedBy || revertidos.has(a.id));
}

export function capitalDeObligacion(obligacion: ApiObligation): number {
  return (obligacion.entries ?? [])
    .filter((a) => a.type === ASIENTO_DE_OBLIGACION.desembolso || a.type === ASIENTO_DE_OBLIGACION.cargo)
    .reduce((total, a) => total + parseMoney(a.principalDelta), 0);
}

export function abonosDeObligacion(obligacion: ApiObligation) {
  const entradas = obligacion.entries ?? [];
  const revertidos = new Set(entradas.map((a) => a.reversalOf).filter(Boolean));
  return entradas.filter(
    (a) => a.type === ASIENTO_DE_OBLIGACION.pago && !a.reversalOf && !a.reversedBy && !revertidos.has(a.id),
  );
}

/** Compara el capital amortizado con el capital exigible de cada cuota, sin contar intereses como capital. */
export function pagosQueCubrenCuotas(obligacion: ApiObligation) {
  const cronograma = obligacion.terms?.capitalSchedule;
  const meses = cronograma?.plan.remainingPayments ?? obligacion.terms?.termMonths;
  const capital = cronograma ? parseMoney(cronograma.principalAfter) : capitalDeObligacion(obligacion);
  const cobertura = new Map<number, ReturnType<typeof abonosDeObligacion>[number]>();
  if (!meses || capital <= 0) return cobertura;
  const entradas = obligacion.entries ?? [];
  const indiceDelAbono = cronograma ? entradas.findIndex((a) => a.id === cronograma.entryId) : -1;
  const pagos = abonosDeObligacion(obligacion).filter(
    (pago) =>
      !cronograma || (indiceDelAbono >= 0 ? entradas.indexOf(pago) > indiceDelAbono : pago.date > cronograma.appliedOn),
  );
  pagos.sort((a, b) => a.date.localeCompare(b.date));
  const tasa = Math.max(0, tasaMensualDeObligacion(obligacion) ?? 0);
  const cuota = cronograma ? parseMoney(cronograma.plan.regularPayment) : cuotaFija(capital, enFraccion(tasa), meses);
  let pendiente = capital;
  let amortizado = 0;
  let indice = 0;
  for (let numero = 1; numero <= meses; numero++) {
    const cuotaDelMes = cronograma && numero === meses ? parseMoney(cronograma.plan.lastPayment) : cuota;
    pendiente = Math.max(0, pendiente * (1 + tasa) - cuotaDelMes);
    const minimo = capital - pendiente;
    while (indice < pagos.length && (indice === 0 || minimo > amortizado + 0.005)) {
      amortizado -= parseMoney(pagos[indice].principalDelta);
      indice++;
    }
    if (!indice || minimo > amortizado + 0.005) break;
    cobertura.set(numero, pagos[indice - 1]);
  }
  return cobertura;
}

export function describirNumeroDeCuota(
  numero: number,
  total: number,
  t: (clave: string, params: Record<string, string | number>) => string,
): string {
  return t('people.debts.installmentOf', { current: numero, total });
}

export function cuotasCubiertas(obligacion: ApiObligation): number {
  if (obligacionSaldada(obligacion))
    return obligacion.terms?.capitalSchedule?.plan.remainingPayments ?? obligacion.terms?.termMonths ?? 0;
  return pagosQueCubrenCuotas(obligacion).size;
}

export function cuotaDeObligacion(obligacion: ApiObligation): number | null {
  const cronograma = obligacion.terms?.capitalSchedule;
  if (cronograma) return cronograma.plan.remainingPayments ? parseMoney(cronograma.plan.regularPayment) : null;
  const total = obligacion.terms?.termMonths;
  if (!total) return null;
  const tasa = enFraccion(tasaMensualDeObligacion(obligacion) ?? 0);
  return Math.round(cuotaFija(capitalDeObligacion(obligacion) || parseMoney(obligacion.totalOutstanding), tasa, total));
}
