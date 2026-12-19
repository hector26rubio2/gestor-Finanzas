import { Injectable, effect, inject, untracked } from '@angular/core';
import { AppStore } from '@core/state';
import type { PlanningFachada } from './planning.fachada';

export interface BorradorEntreVistas {
  readonly estado: string;
  readonly objetivo: ReturnType<PlanningFachada['planningTab']>;
  readonly mes: string;
  readonly semana: string;
  readonly plan: { readonly id: string; readonly base: string | null } | undefined;
}

@Injectable({ providedIn: 'root' })
export class BorradorEntreVistasServicio {
  private readonly store = inject(AppStore);
  private borrador?: { usuario: string; organizacion: string; datos: BorradorEntreVistas };

  constructor() {
    effect(() => {
      const usuario = this.store.user()?.id;
      const organizacion = this.store.organization()?.id;
      untracked(() => {
        if (this.borrador && (this.borrador.usuario !== usuario || this.borrador.organizacion !== organizacion)) {
          this.borrador = undefined;
        }
      });
    });
  }

  guardar(datos: BorradorEntreVistas): void {
    const usuario = this.store.user()?.id;
    const organizacion = this.store.organization()?.id;
    if (usuario && organizacion) this.borrador = { usuario, organizacion, datos };
  }

  recuperar(): BorradorEntreVistas | undefined {
    const borrador = this.borrador;
    this.borrador = undefined;
    if (
      borrador &&
      borrador.usuario === this.store.user()?.id &&
      borrador.organizacion === this.store.organization()?.id
    ) {
      return borrador.datos;
    }
    return undefined;
  }
}
