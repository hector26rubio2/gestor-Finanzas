import { computed, inject, Injectable } from '@angular/core';
import { P } from '@core/modelo/permissions';
import { AppStore, CAPABILITIES, FEATURES } from '@core/state/store';
import type { Modo } from './borrador';

export interface ModalidadDeCarga {
  readonly id: Modo;
  readonly nombre: string;
  readonly permiso: string;
}

export const MODALIDADES_DE_CARGA: readonly ModalidadDeCarga[] = [
  { id: 'archivo', nombre: 'Subir archivo', permiso: P.importacion.archivos },
  { id: 'manual', nombre: 'Crear manualmente', permiso: P.importacion.manual },
  { id: 'pegar', nombre: 'Pegar datos', permiso: P.importacion.pegar },
];

@Injectable()
export class CargaAcceso {
  private readonly store = inject(AppStore);
  private readonly flags = inject(FEATURES);
  private readonly caps = inject(CAPABILITIES);
  private readonly contexto = computed(() =>
    JSON.stringify([this.store.user()?.id, this.store.organization()?.id, this.store.user()?.capabilities]),
  );
  private readonly origen = this.contexto();

  readonly acceso = () =>
    this.flags.enabled('import') && this.caps.allows(P.importacion.ver) && this.origen === this.contexto();
  readonly preview = () => this.acceso() && this.caps.allows(P.importacion.previsualizar);
  readonly disponibles = computed(() =>
    MODALIDADES_DE_CARGA.filter((m) => this.acceso() && this.caps.allows(m.permiso)),
  );

  permite(permiso: string): boolean {
    return this.caps.allows(permiso);
  }

  permiteModo(modo: Modo): boolean {
    return this.disponibles().some((m) => m.id === modo);
  }
}
