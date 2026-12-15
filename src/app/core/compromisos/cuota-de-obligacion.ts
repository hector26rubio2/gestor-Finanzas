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

export function cuotaDeObligacion(obligacion: ApiObligation): number | null {
  const total = obligacion.terms?.termMonths;
  if (!total) return null;
  const tasa = enFraccion(obligacion.terms?.monthlyRate ?? 0);
  return Math.round(cuotaFija(capitalDeObligacion(obligacion) || parseMoney(obligacion.totalOutstanding), tasa, total));
}
