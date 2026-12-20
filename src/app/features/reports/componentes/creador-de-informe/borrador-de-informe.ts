import { Injectable, computed, inject, linkedSignal } from '@angular/core';
import { AppStore } from '@core/state';
import type { VistaDeReporte } from '@shared/tablero/dashboard-layout.service';

export const MAX_GRAFICAS_DE_INFORME = 12;
export type FuenteDeGrafica = 'base' | 'anterior';
export type GraficaDeInforme = VistaDeReporte & { readonly fuente: FuenteDeGrafica };

@Injectable({ providedIn: 'root' })
export class BorradorDeInforme {
  private readonly store = inject(AppStore);
  private readonly alcance = computed(() => JSON.stringify([this.store.user()?.id, this.store.organization()?.id]));
  readonly graficas = linkedSignal({ source: this.alcance, computation: (): readonly GraficaDeInforme[] => [] });
  readonly titulo = linkedSignal({ source: this.alcance, computation: () => '' });
  readonly desde = linkedSignal({ source: this.alcance, computation: () => this.store.hoy().slice(0, 7) + '-01' });
  readonly hasta = linkedSignal({ source: this.alcance, computation: () => this.store.hoy() });
  readonly cuenta = linkedSignal({ source: this.alcance, computation: () => 'all' });
  readonly incluirTabla = linkedSignal({ source: this.alcance, computation: () => true });
  private siguiente = 0;

  agregar(vista: VistaDeReporte): boolean {
    if (this.graficas().length >= MAX_GRAFICAS_DE_INFORME) return false;
    this.graficas.update((lista) => [...lista, { ...vista, id: 'informe-' + ++this.siguiente, fuente: 'base' }]);
    return true;
  }

  actualizar(id: string, cambios: Partial<Omit<GraficaDeInforme, 'id'>>): void {
    this.graficas.update((lista) => lista.map((g) => (g.id === id ? { ...g, ...cambios } : g)));
  }

  quitar(id: string): void {
    this.graficas.update((lista) => lista.filter((g) => g.id !== id));
  }

  mover(id: string, direccion: -1 | 1): void {
    this.graficas.update((lista) => {
      const i = lista.findIndex((g) => g.id === id);
      const j = i + direccion;
      if (i < 0 || j < 0 || j >= lista.length) return lista;
      const nueva = [...lista];
      [nueva[i], nueva[j]] = [nueva[j], nueva[i]];
      return nueva;
    });
  }
}
