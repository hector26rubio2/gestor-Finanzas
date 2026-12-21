import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { PlanningFachada } from '../../../planning.fachada';
import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { PlanTabletaEscenariosComponent } from '../plan-tableta-escenarios/plan-tableta-escenarios';
import { PlanTabletaMetasComponent } from '../plan-tableta-metas/plan-tableta-metas';
import { PlanTabletaPresupuestoDetalleComponent } from '../plan-tableta-presupuesto-detalle/plan-tableta-presupuesto-detalle';
import { PlanTabletaPresupuestosComponent } from '../plan-tableta-presupuestos/plan-tableta-presupuestos';
import { PlanTabletaSimuladorComponent } from '../plan-tableta-simulador/plan-tableta-simulador';

@Component({
  selector: 'app-planning-tableta',
  imports: [
    HlmTooltip,
    IconComponent,
    PlanTabletaEscenariosComponent,
    PlanTabletaMetasComponent,
    PlanTabletaPresupuestoDetalleComponent,
    PlanTabletaPresupuestosComponent,
    PlanTabletaSimuladorComponent,
    SegmentedComponent,
  ],
  template: `
    <div
      class="grid min-w-0 items-stretch gap-4"
      [class]="
        f.horizontal()
          ? 'h-full min-h-0 grid-cols-[3.5rem_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] min-[1180px]:grid-cols-[11rem_minmax(0,1fr)]'
          : 'h-full min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)]'
      "
      [attr.data-orientacion]="f.orientacion()"
    >
      @if (f.horizontal()) {
        <nav
          class="relative grid content-start gap-1 self-stretch overflow-y-auto rounded-card bg-card p-1.5 shadow-card"
          data-slot="navegacion-del-plan"
          [attr.aria-label]="i18n.t('planning.overview.label')"
        >
          @for (item of f.seccionesDelPlan(); track item.valor) {
            <button
              type="button"
              data-slot="seccion-plan"
              class="flex min-h-11 items-center justify-center gap-3 rounded-xl px-2 text-start text-base font-semibold hover:bg-accent/60 min-[1180px]:justify-start min-[1180px]:px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              [class.bg-accent]="item.valor === f.seccion()"
              [class.text-primary]="item.valor === f.seccion()"
              [attr.aria-current]="item.valor === f.seccion() ? 'page' : null"
              [hlmTooltip]="item.etiqueta"
              (click)="f.seccion.set(item.valor)"
            >
              <fin-icon [name]="item.icono" /><span class="max-[1179.98px]:sr-only">{{ item.etiqueta }}</span>
            </button>
          }
        </nav>
      } @else {
        <fin-segmented
          class="block"
          estilo="acento"
          [anchoCompleto]="true"
          [value]="f.seccion()"
          [options]="f.opcionesDeSeccion()"
          [ariaLabel]="i18n.t('planning.overview.label')"
          (valueChange)="f.seccion.set($any($event))"
        />
      }
      <div
        class="min-w-0 gap-4"
        class="relative flex h-full min-h-0 flex-col overflow-y-auto"
        data-slot="contenido-del-plan"
      >
        @switch (f.seccion()) {
          @case ('presupuestos') {
            <div
              class="grid min-h-0 min-w-0 flex-1 items-stretch gap-4"
              [class]="
                f.horizontal()
                  ? 'grid-cols-[minmax(0,1fr)_19rem] grid-rows-[minmax(0,1fr)] min-[1180px]:grid-cols-[minmax(0,1fr)_21rem]'
                  : 'grid-cols-[minmax(0,1fr)]'
              "
            >
              <div class="flex min-h-0 min-w-0 flex-col gap-3">
                <h2 class="shrink-0 text-lg font-bold">
                  {{ i18n.t('planning.overview.budget') }} ·
                  <span class="inline-block first-letter:uppercase">{{ presupuestos.etiquetaDelMes() }}</span>
                </h2>
                <app-plan-tableta-presupuestos
                  class="min-h-0 flex-1"
                  [llena]="true"
                  [seleccionadaId]="f.presupuestoElegidoId()"
                  (elegir)="f.elegirPresupuesto($event)"
                />
              </div>
              @if (f.horizontal()) {
                <section
                  role="region"
                  class="relative min-w-0 overflow-y-auto rounded-card bg-card p-5 shadow-card"
                  data-slot="panel-de-presupuesto"
                  [attr.aria-label]="i18n.t('planning.tablet.budgets.detail')"
                >
                  <app-plan-tableta-presupuesto-detalle [categoriaId]="f.presupuestoElegidoId()" />
                </section>
              }
            </div>
          }
          @case ('metas') {
            <app-plan-tableta-metas
              class="min-h-0 flex-1 [&>ul]:h-full [&>ul>li]:content-center"
              [columnas]="f.horizontal() ? 3 : 2"
            />
          }
          @case ('simulador') {
            <app-plan-tableta-simulador class="shrink-0" [horizontal]="f.horizontal()" />
          }
          @default {
            <app-plan-tableta-escenarios class="shrink-0" [horizontal]="f.horizontal()" />
          }
        }
      </div>
    </div>
    @if (
      !f.horizontal() && f.seccion() === 'presupuestos' && f.panelDePresupuestoAbierto() && f.presupuestoElegidoId()
    ) {
      <div
        class="fixed inset-0 z-40 bg-foreground/30"
        data-slot="velo-del-panel"
        aria-hidden="true"
        (click)="f.cerrarPanelDePresupuesto()"
      ></div>
      <section
        #panelLateral
        role="region"
        tabindex="-1"
        class="fixed inset-y-0 end-0 z-50 w-[420px] max-w-full overflow-y-auto bg-card p-6 shadow-card outline-none"
        data-slot="panel-lateral"
        [attr.aria-label]="i18n.t('planning.tablet.budgets.detail')"
        (keydown.escape)="f.cerrarPanelDePresupuesto()"
      >
        <app-plan-tableta-presupuesto-detalle
          [categoriaId]="f.presupuestoElegidoId()"
          [conCierre]="true"
          (cerrar)="f.cerrarPanelDePresupuesto()"
        />
      </section>
    }
  `,
  host: {
    class: 'flex min-h-0 min-w-0 flex-1 flex-col',
    'data-slot': 'planificacion-tableta',
  },
})
export class PlanningTabletaComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly presupuestos = this.f.presupuestos;
  protected readonly i18n = this.f.i18n;
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panelLateral');

  constructor() {
    effect(() => {
      if (this.f.panelDePresupuestoAbierto())
        queueMicrotask(() => this.panel()?.nativeElement.focus({ preventScroll: true }));
    });
  }
}
