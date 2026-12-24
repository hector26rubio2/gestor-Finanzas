import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { MetasDelPlanComponent } from '../../../componentes/metas-del-plan/metas-del-plan';
import { PresupuestosDelPlanComponent } from '../../../componentes/presupuestos-del-plan/presupuestos-del-plan';
import { SimuladorDelPlanComponent } from '../../../componentes/simulador-del-plan/simulador-del-plan';
import { PlanningFachada } from '../../../planning.fachada';

@Component({
  selector: 'app-planning-movil',
  imports: [
    HlmButton,
    IconComponent,
    MetasDelPlanComponent,
    PresupuestosDelPlanComponent,
    SegmentedComponent,
    SimuladorDelPlanComponent,
  ],
  template: `
    <span class="flex items-center gap-2 text-sm font-semibold text-muted-foreground" data-slot="periodo">
      <fin-icon name="calendar" class="[--icon-size:16px]" />
      <span class="block first-letter:uppercase">{{ f.presupuestos.etiquetaDelMes() }}</span>
    </span>
    <fin-segmented
      class="block"
      estilo="acento"
      [anchoCompleto]="true"
      [value]="f.enSimulador() ? 'simulador' : f.seccion()"
      [options]="f.opcionesDeSeccionMovil()"
      [ariaLabel]="i18n.t('planning.overview.label')"
      (valueChange)="f.seccion.set($any($event))"
    />
    @if (f.seccion() === 'presupuestos') {
      @if (f.adelantoDelSimulador(); as adelanto) {
        <button
          type="button"
          class="flex min-h-14 w-full items-center gap-3 rounded-card bg-card px-4 text-start shadow-card focus-visible:outline-2 focus-visible:outline-ring"
          data-slot="abrir-simulador"
          (click)="f.seccion.set('simulador')"
        >
          <span class="grid min-w-0 flex-1 py-2">
            <span class="text-sm font-semibold">{{ i18n.t('planning.sim.entry.question') }}</span>
            <span class="text-xs font-medium text-primary" data-slot="adelanto-del-simulador">{{ adelanto }}</span>
          </span>
          <fin-icon name="next" class="shrink-0 text-muted-foreground" />
        </button>
      }
      <h2 class="sr-only">{{ i18n.t('planning.overview.budget') }}</h2>
      <fin-presupuestos-del-plan variante="movil" />
    }
    @if (f.seccion() === 'metas') {
      <h2 class="sr-only">{{ i18n.t('planning.overview.goals') }}</h2>
      <fin-metas-del-plan variante="movil" />
    }
    @if (f.simuladorVisitado()) {
      <fin-simulador-del-plan [class.hidden!]="!f.enSimulador()" />
    }
    @if (f.enSimulador() && f.visiblePlanningTabs().length) {
      <button
        hlmBtn
        variant="ghost"
        type="button"
        class="min-h-11 rounded-xl text-primary"
        data-slot="alternar-escenarios"
        (click)="f.seccion.set(f.seccion() === 'escenarios' ? 'simulador' : 'escenarios')"
      >
        {{ i18n.t(f.seccion() === 'escenarios' ? 'planning.scenarios.back' : 'planning.scenarios.see') }}
        <fin-icon name="next" />
      </button>
    }
  `,
  host: { class: 'grid min-w-0 gap-4', 'data-slot': 'planificacion-movil' },
})
export class PlanningMovilComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = this.f.i18n;
}
