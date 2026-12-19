import { traerMovimientosFiltrados } from '../historia/movimientos-del-periodo';
import type { ApiMovement, FinanceApiClient } from '@core/api';
import type { I18nService } from '@core/i18n';
import { toMovement } from '@core/modelo';
import type { MovementKindCatalog } from '@core/utils';
import type { Movement } from '@core/state';

export async function traerMovimientosDeTarjetas(
  api: FinanceApiClient,
  i18n: I18nService,
  catalogo: MovementKindCatalog,
  tarjetas: readonly string[],
  alMapear?: (fila: ApiMovement, movimiento: Movement) => void,
): Promise<Movement[]> {
  if (!tarjetas.length) return [];
  const resultado = await traerMovimientosFiltrados(api, { cards: [...tarjetas] });
  if (!resultado.completos) throw new Error('El historial de tarjetas quedó incompleto.');
  return resultado.movs.map((fila) => {
    const movimiento = toMovement(i18n, catalogo, fila);
    alMapear?.(fila, movimiento);
    return movimiento;
  });
}
