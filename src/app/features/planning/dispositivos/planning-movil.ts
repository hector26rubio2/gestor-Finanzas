import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { BudgetsFachada } from '@features/budgets/budgets-fachada';
import { I18nService } from '@core/i18n';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { PlanningFachada } from '../planning-fachada';
import { GraficasDelSimuladorComponent } from '../partes/graficas-del-simulador';
import { MetasDelPlanComponent } from '../partes/metas-del-plan';
import { MetricasDelSimuladorComponent } from '../partes/metricas-del-simulador';
import { ParametrosDelSimuladorComponent } from '../partes/parametros-del-simulador';
import { PresupuestosDelPlanComponent } from '../partes/presupuestos-del-plan';
import { SelectorDeObjetivoComponent } from '../partes/selector-de-objetivo';

@Component({
  selector: 'app-planning-movil',
  imports: [
    HlmButton,
    HojaComponent,
    IconComponent,
    SegmentedComponent,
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
    </div>
    <fin-segmented
      estilo="acento"
      [value]="f.vistaPrincipal()"
      [options]="f.opcionesPrincipales()"
      [ariaLabel]="i18n.t('planning.overview.label')"
      (valueChange)="f.vistaPrincipal.set($any($event))"
    />
    @if (f.vistaPrincipal() === 'presupuesto') {
      <fin-presupuestos-del-plan [columnas]="1" />
    } @else {
      <fin-metas-del-plan />
    }
    <button
      hlmBtn
      variant="outline"
      type="button"
      class="min-h-12 w-full justify-between rounded-2xl border-primary"
      data-slot="abrir-simulador"
      (click)="f.simuladorAbierto.set(true)"
    >
      <span>{{ i18n.t('planning.overview.advanced') }}</span>
      <fin-icon name="chevronUp" />
    </button>
    <fin-hoja [(abierta)]="f.simuladorAbierto" [titulo]="i18n.t('planning.overview.advanced')">
      <div class="grid gap-4" data-slot="simulador-en-hoja">
        <fin-selector-de-objetivo />
        @if (f.visiblePlanningTabs().length) {
          <fin-parametros-del-simulador data-tour="planificacion-parametros" />
          <fin-metricas-del-simulador [columnas]="2" />
          <fin-graficas-del-simulador [columnas]="1" />
          <p class="text-xs text-muted-foreground">{{ i18n.t('planning.disclaimer') }}</p>
        }
      </div>
    </fin-hoja>
  `,
  host: { class: 'grid min-w-0 gap-4', 'data-slot': 'planificacion-movil' },
})
export class PlanningMovilComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly presupuestos = inject(BudgetsFachada);
  protected readonly i18n = inject(I18nService);
}
