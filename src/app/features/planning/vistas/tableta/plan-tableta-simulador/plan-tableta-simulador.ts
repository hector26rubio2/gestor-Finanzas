import { Component, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { PlanningFachada } from '../../../planning.fachada';
import { GraficasDelSimuladorComponent } from '../../../componentes/graficas-del-simulador/graficas-del-simulador';
import { MetricasDelSimuladorComponent } from '../../../componentes/metricas-del-simulador/metricas-del-simulador';
import { ParametrosDelSimuladorComponent } from '../../../componentes/parametros-del-simulador/parametros-del-simulador';
import { SelectorDeObjetivoComponent } from '../../../componentes/selector-de-objetivo/selector-de-objetivo';

@Component({
  selector: 'app-plan-tableta-simulador',
  imports: [
    GraficasDelSimuladorComponent,
    MetricasDelSimuladorComponent,
    ParametrosDelSimuladorComponent,
    SelectorDeObjetivoComponent,
  ],
  host: { class: 'block min-w-0', 'data-slot': 'plan-tableta-simulador' },
  template: `
    <div class="grid min-w-0 gap-5">
      <section class="min-w-0 rounded-card bg-card p-4 shadow-card" data-slot="objetivo-del-simulador">
        <fin-selector-de-objetivo />
      </section>
      @if (f.visiblePlanningTabs().length) {
        <div
          class="grid min-w-0 items-start gap-5"
          [class]="
            horizontal()
              ? 'grid-cols-[20rem_minmax(0,1fr)] min-[1180px]:grid-cols-[22rem_minmax(0,1fr)]'
              : 'grid-cols-1'
          "
        >
          <section
            class="min-w-0 rounded-card bg-card p-5 shadow-card"
            data-slot="formulario-del-simulador"
            [attr.aria-label]="i18n.t('planning.tablet.simulator.form')"
          >
            <fin-parametros-del-simulador data-tour="planificacion-parametros" />
          </section>
          <section
            class="grid min-w-0 content-start gap-4"
            data-slot="resultado-del-simulador"
            [attr.aria-label]="i18n.t('planning.tablet.simulator.result')"
          >
            <fin-metricas-del-simulador [columnas]="horizontal() ? 2 : 4" [conBarra]="false" />
            <fin-graficas-del-simulador [columnas]="horizontal() ? 1 : 2" />
            <p class="text-xs text-muted-foreground">{{ i18n.t('planning.disclaimer') }}</p>
          </section>
        </div>
      }
    </div>
  `,
})
export class PlanTabletaSimuladorComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
  readonly horizontal = input(true);
}
