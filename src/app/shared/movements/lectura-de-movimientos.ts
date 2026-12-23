import { computed, effect, inject, signal, untracked, type Signal } from '@angular/core';
import { Subject } from 'rxjs';
import { ApiWritesBus, FinanceApiClient, type ApiMovement } from '@core/api';
import { I18nService } from '@core/i18n';
import { P, toMovement } from '@core/modelo';
import { AppStore, CAPABILITIES, type Movement } from '@core/state';
import { recorrerMovimientos, type ConsultaDeRecorrido } from './recorrer-movimientos';

export type EstadoDeLectura = 'inactiva' | 'cargando' | 'completa' | 'incompleta' | 'error' | 'no-disponible';

export interface LecturaDeMovimientos {
  readonly movimientos: Signal<readonly Movement[]>;
  readonly estado: Signal<EstadoDeLectura>;
  reintentar(): void;
}

interface Respuesta {
  readonly clave: string;
  readonly movs: readonly ApiMovement[];
  readonly estado: 'completa' | 'incompleta' | 'error';
}

export function crearLecturaDeMovimientos(
  consulta: Signal<ConsultaDeRecorrido | null>,
  { maximoDePaginas }: { readonly maximoDePaginas?: number } = {},
): LecturaDeMovimientos {
  const store = inject(AppStore);
  const api = inject(FinanceApiClient);
  const i18n = inject(I18nService);
  const escrituras = inject(ApiWritesBus);
  const permisos = inject(CAPABILITIES);
  const respuesta = signal<Respuesta | null>(null);
  const intento = signal(0);

  const disponible = () => store.remoteState() === 'ready' && permisos.allows(P.movimientos.ver);
  const clave = computed(() => {
    const pedida = consulta();
    if (!pedida || !disponible()) return null;
    return JSON.stringify([store.user()?.id, store.organization()?.id, escrituras.version(), intento(), pedida]);
  });
  const vigenteAhora = computed(() => {
    const actual = respuesta();
    return actual && actual.clave === clave() ? actual : null;
  });

  effect((onCleanup) => {
    const pedida = clave();
    if (!pedida) {
      respuesta.set(null);
      return;
    }
    const cancelar = new Subject<void>();
    let abandonada = false;
    onCleanup(() => {
      abandonada = true;
      cancelar.next();
      cancelar.complete();
    });
    const vigente = () => !abandonada && clave() === pedida;
    untracked(() => {
      void recorrerMovimientos(api, consulta()!, { cancelar, vigente, maximoDePaginas })
        .then(({ movs, completos }) => {
          if (vigente()) respuesta.set({ clave: pedida, movs, estado: completos ? 'completa' : 'incompleta' });
        })
        .catch(() => {
          if (vigente()) respuesta.set({ clave: pedida, movs: [], estado: 'error' });
        });
    });
  });

  return {
    movimientos: computed(() => {
      const catalogo = store.kindCatalog();
      return vigenteAhora()?.movs.map((fila) => toMovement(i18n, catalogo, fila)) ?? [];
    }),
    estado: computed(() => {
      if (!consulta()) return 'inactiva';
      if (!clave()) return 'no-disponible';
      return vigenteAhora()?.estado ?? 'cargando';
    }),
    reintentar: () => intento.update((n) => n + 1),
  };
}
