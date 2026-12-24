import { Component, computed, inject, input } from '@angular/core';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { LimitesDelPlanComponent } from '../../../componentes/limites-del-plan/limites-del-plan';
import { MetasDelPlanComponent } from '../../../componentes/metas-del-plan/metas-del-plan';
import { PresupuestosDelPlanComponent } from '../../../componentes/presupuestos-del-plan/presupuestos-del-plan';
import { SimuladorDelPlanComponent } from '../../../componentes/simulador-del-plan/simulador-del-plan';
import { PlanningFachada } from '../../../planning.fachada';

@Component({
  selector: 'app-planning-ultra',
  imports: [
    IconComponent,
    LimitesDelPlanComponent,
    MetasDelPlanComponent,
    PresupuestosDelPlanComponent,
    SegmentedComponent,
    SimuladorDelPlanComponent,
  ],
  template: `
    <div
      class="grid min-w-0 content-start gap-3.5"
      [class]="menuLateral() ? 'min-[1000px]:grid-cols-[12rem_minmax(0,1fr)] items-start' : ''"
    >
      <div class="flex min-w-0 flex-wrap items-center justify-between gap-3" data-slot="secciones-del-plan">
        @if (menuLateral()) {
          <nav
            class="grid w-full grid-cols-4 gap-1 min-[1000px]:grid-cols-1 rounded-card bg-card p-2 shadow-card"
            [attr.aria-label]="f.i18n.t('planning.overview.label')"
          >
            @for (seccion of f.seccionesDelPlan(); track seccion.valor) {
              <button
                type="button"
                class="flex min-h-12 items-center gap-2.5 rounded-xl px-3 text-start text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring"
                [class]="f.seccion() === seccion.valor ? 'bg-accent text-primary' : 'hover:bg-muted'"
                [attr.aria-current]="f.seccion() === seccion.valor ? 'true' : null"
                [attr.data-seccion]="seccion.valor"
                (click)="f.seccion.set(seccion.valor)"
              >
                <fin-icon [name]="seccion.icono" />{{ seccion.etiqueta }}
              </button>
            }
          </nav>
        } @else {
          <fin-segmented
            [value]="f.seccion()"
            [options]="f.opcionesDeSeccion()"
            [anchoCompleto]="orientacionTableta() !== null"
            [class.w-full]="orientacionTableta() !== null"
            [ariaLabel]="f.i18n.t('planning.overview.label')"
            (valueChange)="f.seccion.set($any($event))"
          />
        }
        <span
          class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-card px-3.5 text-sm font-semibold shadow-card"
          data-slot="periodo"
        >
          <fin-icon name="calendar" class="text-primary" />
          <span class="block first-letter:uppercase">{{ f.presupuestos.etiquetaDelMes() }}</span>
        </span>
      </div>
      <div
        class="grid min-w-0 items-start gap-3.5"
        [class]="simuladorConContexto() ? 'grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)]' : ''"
      >
        @if (f.seccion() === 'presupuestos') {
          <fin-limites-del-plan [alLado]="orientacionTableta() !== 'vertical'" />
        }
        @if (f.seccion() === 'metas') {
          <section class="min-w-0 rounded-card bg-card p-4 shadow-card" data-slot="panel-metas">
            <h2 class="text-base font-bold">{{ f.i18n.t('planning.overview.goals') }}</h2>
            <fin-metas-del-plan [ultra]="true" [tableta]="orientacionTableta() !== null" />
          </section>
        }
        @if (f.simuladorVisitado()) {
          <fin-simulador-del-plan [class.hidden!]="!f.enSimulador()" [orientacionTableta]="orientacionTableta()" />
        }
        @if (simuladorConContexto()) {
          <div class="grid min-w-0 gap-3.5" data-slot="contexto-del-plan">
            <section class="min-w-0 rounded-card bg-card p-4 shadow-card" data-slot="panel-presupuestos">
              <fin-presupuestos-del-plan [columnas]="1" />
            </section>
            <section class="min-w-0 rounded-card bg-card p-4 shadow-card" data-slot="panel-metas">
              <h2 class="text-base font-bold">{{ f.i18n.t('planning.overview.goals') }}</h2>
              <fin-metas-del-plan [ultra]="true" />
            </section>
          </div>
        }
      </div>
    </div>
  `,
  host: {
    class: 'block min-w-0 pb-8',
    '[attr.data-slot]': "compacto() ? 'planificacion-compartida-compacta' : 'planificacion-ultra'",
  },
})
export class PlanningUltraComponent {
  readonly compacto = input(false);
  readonly orientacionTableta = input<'vertical' | 'horizontal' | null>(null);
  protected readonly f = inject(PlanningFachada);
  protected readonly menuLateral = computed(() => this.orientacionTableta() === 'horizontal');
  protected readonly simuladorConContexto = computed(() => !this.compacto() && this.f.enSimulador());
}
