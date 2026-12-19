import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { PlanningFachada } from '../../../planning.fachada';
import { CentroDePlanificacionComponent } from '../../../componentes/centro-de-planificacion';
import { GraficasDelSimuladorComponent } from '../../../componentes/graficas-del-simulador/graficas-del-simulador';
import { MetasDelPlanComponent } from '../../../componentes/metas-del-plan/metas-del-plan';
import { MetricasDelSimuladorComponent } from '../../../componentes/metricas-del-simulador/metricas-del-simulador';
import { ParametrosDelSimuladorComponent } from '../../../componentes/parametros-del-simulador/parametros-del-simulador';
import { PresupuestosDelPlanComponent } from '../../../componentes/presupuestos-del-plan/presupuestos-del-plan';
import { SelectorDeObjetivoComponent } from '../../../componentes/selector-de-objetivo/selector-de-objetivo';

@Component({
  selector: 'app-planning-escritorio',
  imports: [
    IconComponent,
    CentroDePlanificacionComponent,
    GraficasDelSimuladorComponent,
    MetasDelPlanComponent,
    MetricasDelSimuladorComponent,
    ParametrosDelSimuladorComponent,
    PresupuestosDelPlanComponent,
    SelectorDeObjetivoComponent,
  ],
  template: `
    <div
      class="grid h-full min-h-0 min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] items-stretch gap-5"
    >
      <div class="grid min-w-0 gap-5 relative min-h-0 content-start overflow-y-auto" data-slot="columna-presupuestos">
        <section class="min-w-0 rounded-2xl border border-border bg-card/40 p-4" data-slot="panel-presupuestos">
          <fin-presupuestos-del-plan [columnas]="2" />
        </section>
        <section class="grid min-w-0 gap-3" data-slot="panel-metas">
          <h2 class="flex items-center gap-2 text-base font-semibold">
            <fin-icon name="flag" />{{ i18n.t('planning.overview.goals') }}
          </h2>
          <fin-metas-del-plan />
        </section>
      </div>
      <section
        class="grid min-w-0 gap-4 rounded-2xl border border-border bg-card p-4 relative min-h-0 content-start overflow-y-auto"
        data-slot="panel-simulador"
        [attr.aria-label]="i18n.t('planning.overview.advanced')"
      >
        <fin-selector-de-objetivo />
        @if (f.visiblePlanningTabs().length) {
          <fin-parametros-del-simulador data-tour="planificacion-parametros" />
          <fin-metricas-del-simulador [columnas]="2" />
          <fin-centro-de-planificacion [soloGrafica]="true" />
          <fin-graficas-del-simulador [columnas]="1" />
          <p class="text-xs text-muted-foreground">{{ i18n.t('planning.disclaimer') }}</p>
        }
      </section>
    </div>
  `,
  host: { class: 'block h-full min-h-0 min-w-0', 'data-slot': 'planificacion-escritorio' },
})
export class PlanningEscritorioComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly presupuestos = inject(PlanningFachada).presupuestos;
  protected readonly i18n = inject(I18nService);
}
