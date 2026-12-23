import { computed, inject, signal } from '@angular/core';
import { CAPABILITIES } from '@core/state';
import { P } from '@core/modelo';
import { DashboardLayoutService } from '@shared/tablero/dashboard-layout.service';
import { CUSTOM_KPI_PREFIX, FIXED_KPI_PREFIX } from '../kpis/kpi-strip/kpi-strip';

export interface FuenteDeDiseno {
  indicadoresFijos: () => readonly { key: string; label: string }[];
  indicadoresPropios: () => readonly { id: string; label: string }[];
  hayWidgetsOcultos: () => boolean;
  eliminarIndicador: (id: string) => void;
}

export class DisenoDeIndicadores {
  private readonly caps = inject(CAPABILITIES);
  private readonly layout = inject(DashboardLayoutService);

  constructor(private readonly fuente: FuenteDeDiseno) {}

  readonly kpiFlowVisible = computed(() => {
    const ocultos = this.layout.hiddenWidgets();
    return this.layout.kpiFlow().filter((item) => !ocultos.includes(item.id));
  });
  readonly kpisOcultos = computed(() => {
    const ocultos = this.layout.hiddenWidgets();
    return [
      ...this.fuente.indicadoresFijos().map((kpi) => ({ id: FIXED_KPI_PREFIX + kpi.key, label: kpi.label })),
      ...this.fuente.indicadoresPropios().map((kpi) => ({ id: CUSTOM_KPI_PREFIX + kpi.id, label: kpi.label })),
    ].filter((kpi) => ocultos.includes(kpi.id));
  });
  readonly hayOcultos = computed(() => this.fuente.hayWidgetsOcultos() || this.kpisOcultos().length > 0);
  readonly kpiPorEliminar = signal<{ id: string; label: string } | null>(null);

  readonly ocultarKpi = (id: string): void => {
    if (!this.caps.allows(P.dashboard.widget.deshabilitar)) return;
    const ocultos = this.layout.hiddenWidgets();
    if (!ocultos.includes(id)) this.layout.saveHiddenWidgets([...ocultos, id]);
  };
  readonly mostrarKpi = (id: string): void => {
    if (!this.caps.allows(P.dashboard.widget.deshabilitar)) return;
    this.layout.saveHiddenWidgets(this.layout.hiddenWidgets().filter((oculto) => oculto !== id));
  };
  readonly moverKpi = (id: string, direccion: number): void => {
    const visibles = this.kpiFlowVisible();
    const vecino = visibles[visibles.findIndex((item) => item.id === id) + direccion];
    if (vecino) this.soltarPorId(id, vecino.id);
  };
  readonly soltarKpi = (desde: number, hasta: number): void => {
    const visibles = this.kpiFlowVisible();
    if (visibles[desde] && visibles[hasta]) this.soltarPorId(visibles[desde].id, visibles[hasta].id);
  };
  readonly pedirEliminarKpi = (customId: string): void => {
    const kpi = this.fuente.indicadoresPropios().find((candidato) => candidato.id === customId);
    if (kpi) this.kpiPorEliminar.set({ id: kpi.id, label: kpi.label });
  };
  readonly confirmarEliminarKpi = (): void => {
    const kpi = this.kpiPorEliminar();
    this.kpiPorEliminar.set(null);
    if (kpi) this.fuente.eliminarIndicador(kpi.id);
  };

  private soltarPorId(origen: string, destino: string): void {
    const todos = this.layout.kpiFlow();
    this.layout.dropKpi(
      todos.findIndex((item) => item.id === origen),
      todos.findIndex((item) => item.id === destino),
    );
  }
}
