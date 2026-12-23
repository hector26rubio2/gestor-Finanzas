import { computed, inject, Injectable } from '@angular/core';
import { P } from '@core/modelo/permissions';
import { AppStore, CAPABILITIES, FEATURES } from '@core/state/store';
import type { Lote } from './borrador';

@Injectable({ providedIn: 'root' })
export class EntregaDeExtracto {
  private readonly store = inject(AppStore);
  private readonly flags = inject(FEATURES);
  private readonly caps = inject(CAPABILITIES);
  private pendiente: { readonly lote: Lote; readonly contexto: string } | null = null;

  readonly disponible = computed(
    () =>
      this.flags.enabled('import') &&
      [P.movimientos.crear, P.importacion.ver, P.importacion.archivos, P.importacion.previsualizar].every((permiso) =>
        this.caps.allows(permiso),
      ),
  );

  entregar(lote: Lote): void {
    this.pendiente = { lote, contexto: this.contexto() };
  }

  recoger(): Lote | null {
    const pendiente = this.pendiente;
    this.pendiente = null;
    return pendiente && pendiente.contexto === this.contexto() && this.disponible() ? pendiente.lote : null;
  }

  private contexto(): string {
    return JSON.stringify([this.store.user()?.id, this.store.organization()?.id]);
  }
}
