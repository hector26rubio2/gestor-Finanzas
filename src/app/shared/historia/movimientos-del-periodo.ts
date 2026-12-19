import { Signal, computed, effect, inject, signal, untracked } from '@angular/core';
import { Subject, firstValueFrom, takeUntil } from 'rxjs';
import { FinanceApiClient, ApiWritesBus } from '@core/api';
import type { ApiMovement } from '@core/api';
import type { MovementQuery } from '@core/api/shared-api-types';
import { I18nService } from '@core/i18n';
import { toMovement } from '@core/modelo';
import type { Movement } from '@core/state';
import { AppStore } from '@core/state';
import type { Rango } from './historia';

const TAMANO_DE_PAGINA = 100;
const PAGINAS_SIN_TOTAL = 40;

export interface MovimientosDelPeriodo {
  readonly movimientos: Signal<readonly Movement[]>;
  readonly cargando: Signal<boolean>;
  readonly completos: Signal<boolean>;
  readonly error: Signal<boolean>;
  reintentar(): void;
}

export function crearMovimientosDelPeriodo(rango: Signal<Rango | null>): MovimientosDelPeriodo {
  const store = inject(AppStore);
  const api = inject(FinanceApiClient);
  const i18n = inject(I18nService);
  const escrituras = inject(ApiWritesBus);
  const remotos = signal<{ clave: string; movs: readonly ApiMovement[]; completos: boolean } | null>(null);
  const cargando = signal(false);
  const error = signal(false);
  const intento = signal(0);
  let pedido = 0;

  effect((onCleanup) => {
    const actual = rango();
    intento();
    error.set(false);
    escrituras.version();
    if (!actual || store.remoteState() !== 'ready') {
      remotos.set(null);
      cargando.set(false);
      return;
    }
    const clave = `${actual.start}|${actual.end}`;
    const numero = ++pedido;
    const cancelar = new Subject<void>();
    onCleanup(() => {
      ++pedido;
      cancelar.next();
      cancelar.complete();
    });
    untracked(() => {
      cargando.set(true);
      void traerTodos(api, actual, cancelar)
        .then(({ movs, completos }) => {
          if (numero === pedido) remotos.set({ clave, movs, completos });
        })
        .catch(() => {
          if (numero === pedido) {
            remotos.set(null);
            error.set(true);
          }
        })
        .finally(() => {
          if (numero === pedido) cargando.set(false);
        });
    });
  });

  const movimientos = computed<readonly Movement[]>(() => {
    const actual = rango();
    if (!actual) return [];
    const servidor = remotos();
    if (servidor?.clave === `${actual.start}|${actual.end}`) {
      const catalogo = store.kindCatalog();
      return servidor.movs.map((m) => toMovement(i18n, catalogo, m));
    }
    return store.data().movements.filter((m) => m.date >= actual.start && m.date <= actual.end);
  });

  effect(() => {
    const cargados = movimientos();
    untracked(() => store.recordarMovimientos(cargados));
  });

  return {
    movimientos,
    cargando: cargando.asReadonly(),
    error: error.asReadonly(),
    reintentar: () => intento.update((n) => n + 1),
    completos: computed(() => {
      const actual = rango();
      const datos = remotos();
      return !!actual && !cargando() && datos?.clave === `${actual.start}|${actual.end}` && datos.completos;
    }),
  };
}

/** Export para el resumen anual del calendario: mismo contrato de paginación. */
export async function traerTodos(
  api: FinanceApiClient,
  rango: Rango,
  cancelar?: Subject<void>,
): Promise<{ movs: ApiMovement[]; completos: boolean }> {
  return traerMovimientosFiltrados(api, { range: { start: rango.start, end: rango.end } }, cancelar);
}

export async function traerMovimientosFiltrados(
  api: FinanceApiClient,
  filter: NonNullable<MovementQuery['filter']>,
  cancelar?: Subject<void>,
): Promise<{ movs: ApiMovement[]; completos: boolean }> {
  const movs: ApiMovement[] = [];
  const ids = new Set<string>();
  const cursores = new Set<string>();
  let total: number | null = null;
  let coherente = true;
  let cursor: string | undefined;
  let limite = PAGINAS_SIN_TOTAL;
  for (let pagina = 1; pagina <= limite; pagina++) {
    const consulta = api.movements({
      page: pagina,
      pageSize: TAMANO_DE_PAGINA,
      after: cursor,
      filter,
    });
    const respuesta = await firstValueFrom(cancelar ? consulta.pipe(takeUntil(cancelar)) : consulta);
    if (typeof respuesta.total === 'number') {
      if (total !== null && total !== respuesta.total) coherente = false;
      if (total === null && Number.isSafeInteger(respuesta.total) && respuesta.total >= 0) {
        total = respuesta.total;
        limite = Math.max(limite, Math.ceil(total / TAMANO_DE_PAGINA));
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
    if (!respuesta.hasNext) {
      return { movs, completos: coherente && (total === null || total === movs.length) };
    }
    const siguiente = respuesta.nextCursor ?? undefined;
    if (!respuesta.items.length || (cursor && !siguiente) || (siguiente && cursores.has(siguiente))) {
      return { movs, completos: false };
    }
    if (siguiente) cursores.add(siguiente);
    cursor = siguiente;
  }
  return { movs, completos: false };
}
