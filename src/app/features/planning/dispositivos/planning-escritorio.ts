import { Component, inject } from '@angular/core';
import { BudgetsFachada } from '@features/budgets/budgets-fachada';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { PlanningFachada } from '../planning-fachada';
import { GraficasDelSimuladorComponent } from '../partes/graficas-del-simulador';
import { MetasDelPlanComponent } from '../partes/metas-del-plan';
import { MetricasDelSimuladorComponent } from '../partes/metricas-del-simulador';
import { ParametrosDelSimuladorComponent } from '../partes/parametros-del-simulador';
import { PresupuestosDelPlanComponent } from '../partes/presupuestos-del-plan';
import { SelectorDeObjetivoComponent } from '../partes/selector-de-objetivo';

@Component({
  selector: 'app-planning-escritorio',
  imports: [
    IconComponent,
    GraficasDelSimuladorComponent,
    MetasDelPlanComponent,
    MetricasDelSimuladorComponent,
    ParametrosDelSimuladorComponent,
    PresupuestosDelPlanComponent,
    SelectorDeObjetivoComponent,
  ],
  template: `
    <div class="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-5">
      <div class="grid min-w-0 gap-5">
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
        class="grid min-w-0 gap-4 rounded-2xl border border-border bg-card p-4"
        data-slot="panel-simulador"
        [attr.aria-label]="i18n.t('planning.overview.advanced')"
      >
        <fin-selector-de-objetivo />
        @if (f.visiblePlanningTabs().length) {
          <fin-parametros-del-simulador data-tour="planificacion-parametros" />
          <fin-metricas-del-simulador [columnas]="2" />
          <fin-graficas-del-simulador [columnas]="1" />
          <p class="text-xs text-muted-foreground">{{ i18n.t('planning.disclaimer') }}</p>
        }
      </section>
    </div>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'planificacion-escritorio' },
})
export class PlanningEscritorioComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly presupuestos = inject(BudgetsFachada);
  protected readonly i18n = inject(I18nService);
}
