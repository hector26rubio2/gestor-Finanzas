import { HEALTHY_UTILIZATION_PERCENT } from './card-insights';

export type NivelDeUso = 'ok' | 'alerta' | 'excedido';

export interface UsoDeCredito {
  porcentaje: number;
  disponible: number;
  nivel: NivelDeUso;
}

const UMBRAL_DE_ALERTA = HEALTHY_UTILIZATION_PERCENT;

export function usoDeCredito(deuda: number, limite: number | undefined): UsoDeCredito {
  if (!limite || limite <= 0) return { porcentaje: 0, disponible: 0, nivel: 'ok' };
  const pendiente = Math.max(0, deuda);
  const porcentaje = Math.min(100, Math.round((pendiente / limite) * 100));
  const nivel = pendiente >= limite ? 'excedido' : porcentaje > UMBRAL_DE_ALERTA ? 'alerta' : 'ok';
  return { porcentaje, disponible: Math.max(0, limite - pendiente), nivel };
}
