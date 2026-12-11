import { Component, inject } from '@angular/core';
import { BudgetsFachada } from '@features/budgets/budgets-fachada';
import { I18nService } from '@core/i18n';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { PlanningFachada } from '../planning-fachada';
import { GraficasDelSimuladorComponent } from '../partes/graficas-del-simulador';
import { MetasMovilComponent } from '../partes/metas-movil';
import { MetricasDelSimuladorComponent } from '../partes/metricas-del-simulador';
import { ParametrosDelSimuladorComponent } from '../partes/parametros-del-simulador';
import { PresupuestosMovilComponent } from '../partes/presupuestos-movil';
import { SelectorDeObjetivoComponent } from '../partes/selector-de-objetivo';

@Component({
  selector: 'app-planning-movil',
  imports: [
    HojaComponent,
    IconComponent,
    SegmentedComponent,
    GraficasDelSimuladorComponent,
    MetasMovilComponent,
    MetricasDelSimuladorComponent,
    ParametrosDelSimuladorComponent,
    PresupuestosMovilComponent,
    SelectorDeObjetivoComponent,
  ],
  template: `
    <div class="flex items-center">
      <span
        class="inline-flex min-h-9 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-sm font-semibold"
        data-slot="periodo"
      >
        <fin-icon name="calendar" class="[--icon-size:16px]" /><span class="block first-letter:uppercase">{{
          presupuestos.etiquetaDelMes()
        }}</span>
        <fin-icon name="chevronDown" class="text-muted-foreground [--icon-size:16px]" />
      </span>
    </div>
    <fin-segmented
      class="block"
      estilo="acento"
      [anchoCompleto]="true"
      [value]="f.vistaPrincipal()"
      [options]="f.opcionesPrincipales()"
      [ariaLabel]="i18n.t('planning.overview.label')"
      (valueChange)="f.vistaPrincipal.set($any($event))"
    />
    @if (f.vistaPrincipal() === 'presupuesto') {
      <h2 class="text-base font-bold">
        {{ i18n.t('planning.overview.budget') }} ·
        <span class="inline-block first-letter:uppercase">{{ presupuestos.etiquetaDelMes() }}</span>
      </h2>
      <fin-presupuestos-movil />
    } @else {
      <h2 class="text-base font-bold">{{ i18n.t('planning.overview.goals') }}</h2>
      <fin-metas-movil />
    }
    <button
      type="button"
      class="flex min-h-14 w-full items-center gap-3 rounded-card bg-card px-4 text-start shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      data-slot="abrir-simulador"
      (click)="f.simuladorAbierto.set(true)"
    >
      <span class="grid size-10 flex-none place-items-center rounded-xl bg-accent text-primary">
        <fin-icon name="planning" />
      </span>
      <span class="min-w-0 flex-1 truncate text-sm font-semibold">{{ i18n.t('planning.overview.advanced') }}</span>
      <fin-icon name="next" class="shrink-0 text-muted-foreground [--icon-size:18px]" />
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
