import { Signal, computed, effect, inject, signal, untracked } from '@angular/core';
import { forkJoin, firstValueFrom, map, of } from 'rxjs';
import { FinanceApiClient, type ApiMovement } from '@core/api';
import { I18nService } from '@core/i18n';
import { toMovement } from '@core/modelo';
import { AppStore, type Movement } from '@core/state';
import { addDaysToIso } from '@core/utils/dates';
import type { Rango } from './historia';

export const MAXIMO_DE_PROXIMOS = 7;

export interface ResumenDelAnio {
  readonly conteosPorMes: Signal<readonly number[] | null>;
  readonly proximos: Signal<readonly Movement[]>;
  readonly cargando: Signal<boolean>;
  readonly fallo: Signal<boolean>;
  reintentar(): void;
}

export function crearResumenDelAnio(
  rangoAnual: Signal<Rango | null>,
  maximoProximos = MAXIMO_DE_PROXIMOS,
): ResumenDelAnio {
  const store = inject(AppStore);
  const api = inject(FinanceApiClient);
  const i18n = inject(I18nService);
  const remoto = signal<{
    clave: string;
    conteos: readonly number[];
    proximos: readonly ApiMovement[];
  } | null>(null);
  const cargando = signal(false);
  const fallo = signal(false);
  const intento = signal(0);
  let pedido = 0;
  const claveDe = (rango: Rango) =>
    `${store.user()?.id ?? ''}|${store.organization()?.id ?? ''}|${rango.start}|${rango.end}`;

  effect(() => {
    const actual = rangoAnual();
    store.revisionDeMovimientos();
    intento();
    const numero = ++pedido;
    fallo.set(false);
    if (!actual || store.remoteState() !== 'ready') {
      cargando.set(false);
      return;
    }
    const clave = claveDe(actual);
    const manana = addDaysToIso(store.hoy(), 1);
    const start = manana > actual.start ? manana : actual.start;
    const vigente = () => numero === pedido && untracked(() => claveDe(actual)) === clave;
    untracked(() => {
      cargando.set(true);
      void firstValueFrom(
        forkJoin({
          conteos: api.monthlyMovementCounts(Number(actual.start.slice(0, 4))),
          proximos:
            start > actual.end
              ? of([])
              : api
                  .movements({
                    page: 1,
                    pageSize: maximoProximos,
                    direction: 0,
                    filter: { range: { start, end: actual.end } },
                  })
                  .pipe(map((pagina) => pagina.items)),
        }),
      )
        .then((datos) => {
          if (vigente()) remoto.set({ clave, ...datos });
        })
        .catch(() => {
          if (!vigente()) return;
          remoto.set(null);
          fallo.set(true);
        })
        .finally(() => {
          if (vigente()) cargando.set(false);
        });
    });
  });

  const delAnio = computed(() => {
    const actual = rangoAnual();
    const datos = remoto();
    return actual && datos?.clave === claveDe(actual) ? datos : null;
  });
  const conteosPorMes = computed(() => delAnio()?.conteos ?? null);
  const proximos = computed<readonly Movement[]>(() =>
    (delAnio()?.proximos ?? []).map((movimiento) => toMovement(i18n, store.kindCatalog(), movimiento)),
  );

  effect(() => {
    const cargados = proximos();
    untracked(() => store.recordarMovimientos(cargados));
  });

  return {
    conteosPorMes,
    proximos,
    cargando: cargando.asReadonly(),
    fallo: fallo.asReadonly(),
    reintentar: () => intento.update((valor) => valor + 1),
  };
}
