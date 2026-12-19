import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { PlanningFachada } from '../../../planning.fachada';
import { CentroDePlanificacionComponent } from '../../../componentes/centro-de-planificacion';
import { GraficasDelSimuladorComponent } from '../../../componentes/graficas-del-simulador/graficas-del-simulador';
import { MetasDelPlanComponent } from '../../../componentes/metas-del-plan/metas-del-plan';
import { MetricasDelSimuladorComponent } from '../../../componentes/metricas-del-simulador/metricas-del-simulador';
import { ParametrosDelSimuladorComponent } from '../../../componentes/parametros-del-simulador/parametros-del-simulador';
import { PresupuestosDelPlanComponent } from '../../../componentes/presupuestos-del-plan/presupuestos-del-plan';
import { ResultadoDelSimuladorComponent } from '../../../componentes/resultado-del-simulador/resultado-del-simulador';
import { SelectorDeObjetivoComponent } from '../../../componentes/selector-de-objetivo/selector-de-objetivo';

@Component({
  selector: 'app-planning-movil',
  imports: [
    HojaComponent,
    IconComponent,
    SegmentedComponent,
    CentroDePlanificacionComponent,
    GraficasDelSimuladorComponent,
    MetasDelPlanComponent,
    MetricasDelSimuladorComponent,
    ParametrosDelSimuladorComponent,
    PresupuestosDelPlanComponent,
    ResultadoDelSimuladorComponent,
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
      <h2 class="sr-only">
        {{ i18n.t('planning.overview.budget') }} ·
        <span class="inline-block first-letter:uppercase">{{ presupuestos.etiquetaDelMes() }}</span>
      </h2>
      <fin-presupuestos-del-plan variante="movil" />
    } @else {
      <h2 class="sr-only">{{ i18n.t('planning.overview.goals') }}</h2>
      <fin-metas-del-plan variante="movil" />
    }
    <button
      type="button"
      class="flex min-h-16 w-full items-center gap-3 rounded-card bg-card px-4 text-start shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      data-slot="abrir-simulador"
      (click)="f.simuladorAbierto.set(true)"
    >
      <span class="grid size-10 flex-none place-items-center rounded-xl bg-accent text-primary">
        <fin-icon name="planning" />
      </span>
      <span class="grid min-w-0 flex-1 gap-0.5 py-2">
        <span class="text-sm font-semibold">{{ i18n.t('planning.sim.entry.question') }}</span>
        @if (f.adelantoDelSimulador(); as adelanto) {
          <span class="truncate text-xs font-medium text-primary" data-slot="adelanto-del-simulador">{{
            adelanto
          }}</span>
        } @else {
          <span class="truncate text-xs text-muted-foreground">{{ i18n.t('planning.overview.advanced') }}</span>
        }
      </span>
      <fin-icon name="next" class="shrink-0 text-muted-foreground [--icon-size:18px]" />
    </button>
    <fin-hoja [(abierta)]="f.simuladorAbierto" [titulo]="i18n.t('planning.overview.advanced')">
      <div class="grid gap-4" data-slot="simulador-en-hoja">
        @if (f.visiblePlanningTabs().length) {
          <fin-resultado-del-simulador />
        }
        <fin-selector-de-objetivo />
        @if (f.visiblePlanningTabs().length) {
          <fin-parametros-del-simulador data-tour="planificacion-parametros" />
          <fin-metricas-del-simulador [columnas]="2" />
          <fin-centro-de-planificacion [soloGrafica]="true" />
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
  protected readonly presupuestos = inject(PlanningFachada).presupuestos;
  protected readonly i18n = inject(I18nService);
}
