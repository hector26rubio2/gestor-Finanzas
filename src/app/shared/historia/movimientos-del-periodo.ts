import { Signal, computed, effect, inject, signal, untracked } from '@angular/core';
import { Subject } from 'rxjs';
import { FinanceApiClient, ApiWritesBus } from '@core/api';
import type { ApiMovement } from '@core/api';
import type { MovementQuery } from '@core/api/shared-api-types';
import { I18nService } from '@core/i18n';
import { toMovement } from '@core/modelo';
import type { Movement } from '@core/state';
import { AppStore } from '@core/state';
import type { Rango } from './historia';

import { type OpcionesDeRecorrido, recorrerMovimientos } from '../movements/recorrer-movimientos';

export interface MovimientosDelPeriodo {
  readonly movimientos: Signal<readonly Movement[]>;
  readonly movimientosApi: Signal<readonly ApiMovement[] | null>;
  readonly cargando: Signal<boolean>;
  readonly provisional: Signal<boolean>;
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
  const claveDe = (actual: Rango) =>
    JSON.stringify([store.user()?.id, store.organization()?.id, actual.start, actual.end]);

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
    const clave = claveDe(actual);
    const numero = ++pedido;
    const vigente = () => {
      const visible = rango();
      return numero === pedido && store.remoteState() === 'ready' && !!visible && clave === claveDe(visible);
    };
    const cancelar = new Subject<void>();
    onCleanup(() => {
      ++pedido;
      cancelar.next();
      cancelar.complete();
    });
    untracked(() => {
      cargando.set(true);
      void traerTodos(api, actual, { cancelar, vigente })
        .then(({ movs, completos }) => {
          if (vigente()) remotos.set({ clave, movs, completos });
        })
        .catch(() => {
          if (vigente()) {
            remotos.set(null);
            error.set(true);
          }
        })
        .finally(() => {
          if (vigente()) cargando.set(false);
        });
    });
  });

  const movimientos = computed<readonly Movement[]>(() => {
    const actual = rango();
    if (!actual) return [];
    const servidor = remotos();
    if (servidor?.clave === claveDe(actual)) {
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
    movimientosApi: computed(() => {
      const actual = rango();
      const datos = remotos();
      return actual &&
        store.remoteState() === 'ready' &&
        !cargando() &&
        !error() &&
        datos?.clave === claveDe(actual) &&
        datos.completos
        ? datos.movs
        : null;
    }),
    cargando: cargando.asReadonly(),
    provisional: computed(() => {
      const actual = rango();
      return !!actual && cargando() && remotos()?.clave !== claveDe(actual);
    }),
    error: error.asReadonly(),
    reintentar: () => intento.update((n) => n + 1),
    completos: computed(() => {
      const actual = rango();
      const datos = remotos();
      return !!actual && !cargando() && datos?.clave === claveDe(actual) && datos.completos;
    }),
  };
}

/** Export para el resumen anual del calendario: mismo contrato de paginación. */
export async function traerTodos(
  api: FinanceApiClient,
  rango: Rango,
  opciones?: OpcionesDeRecorrido,
): Promise<{ movs: ApiMovement[]; completos: boolean }> {
  return traerMovimientosFiltrados(api, { range: { start: rango.start, end: rango.end } }, opciones);
}

export async function traerMovimientosFiltrados(
  api: FinanceApiClient,
  filter: NonNullable<MovementQuery['filter']>,
  opciones?: OpcionesDeRecorrido,
): Promise<{ movs: ApiMovement[]; completos: boolean }> {
  return recorrerMovimientos(api, { filter }, opciones);
}
