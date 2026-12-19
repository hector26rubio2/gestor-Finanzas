import type { ApiMovement, FinanceApiClient, MovementQuery } from '@core/api';
import { firstValueFrom, takeUntil, type Observable } from 'rxjs';

const TAMANO_DE_PAGINA = 100;
const PAGINAS_SIN_TOTAL = 40;

export type ConsultaDeRecorrido = Omit<MovementQuery, 'page' | 'pageSize' | 'after'>;

export interface OpcionesDeRecorrido {
  readonly cancelar?: Observable<void>;
  readonly vigente?: () => boolean;
  /** Un límite explícito no aumenta aunque el servidor publique el total. */
  readonly maximoDePaginas?: number;
}

/** Recorre la consulta original; nunca presenta un corte parcial como completo. */
export async function recorrerMovimientos(
  api: Pick<FinanceApiClient, 'movements'>,
  consulta: ConsultaDeRecorrido,
  { cancelar, vigente = () => true, maximoDePaginas }: OpcionesDeRecorrido = {},
): Promise<{ movs: ApiMovement[]; completos: boolean }> {
  const movs: ApiMovement[] = [];
  const ids = new Set<string>();
  const cursores = new Set<string>();
  let total: number | null = null;
  let coherente = true;
  let cursor: string | undefined;
  let limite = maximoDePaginas ?? PAGINAS_SIN_TOTAL;
  for (let pagina = 1; pagina <= limite; pagina++) {
    if (!vigente()) break;
    const peticion = api.movements({ ...consulta, page: pagina, pageSize: TAMANO_DE_PAGINA, after: cursor });
    const respuesta = await firstValueFrom(cancelar ? peticion.pipe(takeUntil(cancelar)) : peticion);
    if (!vigente()) break;

    if (typeof respuesta.total === 'number') {
      if (!Number.isSafeInteger(respuesta.total) || respuesta.total < 0) coherente = false;
      else if (total !== null && total !== respuesta.total) coherente = false;
      else if (total === null) {
        total = respuesta.total;
        if (maximoDePaginas === undefined) limite = Math.max(limite, Math.ceil(total / TAMANO_DE_PAGINA));
      }
    }
    for (const movimiento of respuesta.items) {
      if (ids.has(movimiento.id)) {
        coherente = false;
        continue;
      }
      ids.add(movimiento.id);
      movs.push(movimiento);
    }
    if (!respuesta.hasNext) return { movs, completos: coherente && (total === null || total === movs.length) };

    const siguiente = respuesta.nextCursor ?? undefined;
    if (!respuesta.items.length || (cursor && !siguiente) || (siguiente && cursores.has(siguiente))) break;
    if (siguiente) cursores.add(siguiente);
    cursor = siguiente;
  }
  return { movs, completos: false };
}
