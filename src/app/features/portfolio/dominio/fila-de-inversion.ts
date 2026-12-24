import type { Investment } from '@core/state';
import { SIN_DATO } from '@shared/utils';

export const filaDeInversion = (
  i: Investment,
  money: (valor: number, moneda: string) => string,
  rendimiento: (valor: number, costo: number) => string,
) => ({
  id: i.id,
  name: i.name,
  type: i.type,
  institution: i.institution ?? SIN_DATO,
  risk: i.risk ? (i.liquidity ? `${i.risk} · ${i.liquidity}` : i.risk) : SIN_DATO,
  cost: money(i.cost, i.currency),
  value: money(i.value, i.currency),
  return: rendimiento(i.value, i.cost),
  sinValoracion: i.sinValoracion,
  archivada: i.isActive === false,
  ganancia: i.cost === 0 ? 0 : i.value - i.cost,
});
