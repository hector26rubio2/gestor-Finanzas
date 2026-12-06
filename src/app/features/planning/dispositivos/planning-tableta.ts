import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { BudgetsFachada } from '@features/budgets/budgets-fachada';
import { I18nService } from '@core/i18n';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { PlanningFachada } from '../planning-fachada';
import { GraficasDelSimuladorComponent } from '../partes/graficas-del-simulador';
import { MetasDelPlanComponent } from '../partes/metas-del-plan';
import { MetricasDelSimuladorComponent } from '../partes/metricas-del-simulador';
import { ParametrosDelSimuladorComponent } from '../partes/parametros-del-simulador';
import { PresupuestosDelPlanComponent } from '../partes/presupuestos-del-plan';
import { SelectorDeObjetivoComponent } from '../partes/selector-de-objetivo';

@Component({
  selector: 'app-planning-tableta',
  imports: [
    HlmButton,
    HojaComponent,
    IconComponent,
    GraficasDelSimuladorComponent,
    MetasDelPlanComponent,
    MetricasDelSimuladorComponent,
    ParametrosDelSimuladorComponent,
    PresupuestosDelPlanComponent,
    SelectorDeObjetivoComponent,
  ],
  template: `
    <div class="flex items-center justify-between gap-3">
      <span
        class="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold"
        data-slot="periodo"
      >
        <fin-icon name="calendar" /><span class="block first-letter:uppercase">{{
          presupuestos.etiquetaDelMes()
        }}</span>
      </span>
      <button
        hlmBtn
        variant="outline"
        type="button"
        class="min-h-11 rounded-full border-primary px-5"
        data-slot="abrir-simulador"
        (click)="f.simuladorAbierto.set(true)"
      >
        {{ i18n.t('planning.overview.advanced') }}
      </button>
    </div>
    <div class="grid min-w-0 grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-start gap-4">
      <section class="min-w-0" data-slot="panel-presupuestos">
        <fin-presupuestos-del-plan [columnas]="1" />
      </section>
      <section class="grid min-w-0 gap-3" data-slot="panel-metas">
        <h2 class="text-base font-semibold">{{ i18n.t('planning.overview.goals') }}</h2>
        <fin-metas-del-plan />
      </section>
    </div>
    <fin-hoja [(abierta)]="f.simuladorAbierto" [titulo]="i18n.t('planning.overview.advanced')">
      <div class="grid gap-4" data-slot="simulador-en-hoja">
        <fin-selector-de-objetivo />
        @if (f.visiblePlanningTabs().length) {
          <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-start gap-4">
            <fin-parametros-del-simulador data-tour="planificacion-parametros" />
            <div class="grid min-w-0 gap-4">
              <fin-metricas-del-simulador [columnas]="2" />
              <fin-graficas-del-simulador [columnas]="1" />
            </div>
          </div>
          <p class="text-xs text-muted-foreground">{{ i18n.t('planning.disclaimer') }}</p>
        }
      </div>
    </fin-hoja>
  `,
  host: { class: 'grid min-w-0 gap-4', 'data-slot': 'planificacion-tableta' },
})
export class PlanningTabletaComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly presupuestos = inject(BudgetsFachada);
  protected readonly i18n = inject(I18nService);
}
