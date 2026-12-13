import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { BudgetsFachada } from '@features/budgets/budgets-fachada';
import { I18nService } from '@core/i18n';
import type { FilaDePresupuesto } from '@shared/presupuestos';
import { IconComponent } from '@ui/icon';
import { Pantalla } from '@ui/pantalla';
import { SegmentedComponent } from '@ui/segmented';
import { PlanTabletaEscenariosComponent } from './tableta/plan-tableta-escenarios';
import { SECCIONES_DEL_PLAN, type SeccionDelPlan } from './tableta/plan-tableta-logica';
import { PlanTabletaMetasComponent } from './tableta/plan-tableta-metas';
import { PlanTabletaPresupuestoDetalleComponent } from './tableta/plan-tableta-presupuesto-detalle';
import { PlanTabletaPresupuestosComponent } from './tableta/plan-tableta-presupuestos';
import { PlanTabletaSimuladorComponent } from './tableta/plan-tableta-simulador';

@Component({
  selector: 'app-planning-tableta',
  imports: [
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
      class="grid min-w-0 items-start gap-5 pb-4"
      [class]="
        horizontal()
          ? 'grid-cols-[3.5rem_minmax(0,1fr)] min-[1180px]:grid-cols-[11rem_minmax(0,1fr)]'
          : 'grid-cols-[minmax(0,1fr)]'
      "
      [attr.data-orientacion]="orientacion()"
    >
      @if (horizontal()) {
        <nav
          class="sticky top-0 grid gap-1 rounded-card bg-card p-1.5 shadow-card"
          data-slot="navegacion-del-plan"
          [attr.aria-label]="i18n.t('planning.overview.label')"
        >
          @for (item of secciones(); track item.valor) {
            <button
              type="button"
              data-slot="seccion-plan"
              class="flex min-h-11 items-center justify-center gap-3 rounded-xl px-2 text-start text-base font-semibold hover:bg-accent/60 min-[1180px]:justify-start min-[1180px]:px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              [class.bg-accent]="item.valor === seccion()"
              [class.text-primary]="item.valor === seccion()"
              [attr.aria-current]="item.valor === seccion() ? 'page' : null"
              [attr.title]="item.etiqueta"
              (click)="seccion.set(item.valor)"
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
          [value]="seccion()"
          [options]="opciones()"
          [ariaLabel]="i18n.t('planning.overview.label')"
          (valueChange)="seccion.set($any($event))"
        />
      }
      <div class="grid min-w-0 content-start gap-4" data-slot="contenido-del-plan">
        @switch (seccion()) {
          @case ('presupuestos') {
            <div class="flex items-center justify-between gap-3">
              <h2 class="text-lg font-bold">
                {{ i18n.t('planning.overview.budget') }} ·
                <span class="inline-block first-letter:uppercase">{{ presupuestos.etiquetaDelMes() }}</span>
              </h2>
            </div>
            <div
              class="grid min-w-0 items-start gap-5"
              [class]="
                horizontal()
                  ? 'grid-cols-[minmax(0,1fr)_19rem] min-[1180px]:grid-cols-[minmax(0,1fr)_21rem]'
                  : 'grid-cols-[minmax(0,1fr)]'
              "
            >
              <app-plan-tableta-presupuestos [seleccionadaId]="elegidaId()" (elegir)="elegir($event)" />
              @if (horizontal()) {
                <section
                  role="region"
                  class="sticky top-4 max-h-[calc(100dvh-2rem)] min-w-0 overflow-y-auto rounded-card bg-card p-5 shadow-card"
                  data-slot="panel-de-presupuesto"
                  [attr.aria-label]="i18n.t('planning.tablet.budgets.detail')"
                >
                  <app-plan-tableta-presupuesto-detalle [categoriaId]="elegidaId()" />
                </section>
              }
            </div>
          }
          @case ('metas') {
            <app-plan-tableta-metas [columnas]="horizontal() ? 3 : 2" />
          }
          @case ('simulador') {
            <app-plan-tableta-simulador [horizontal]="horizontal()" />
          }
          @default {
            <app-plan-tableta-escenarios [horizontal]="horizontal()" />
          }
        }
      </div>
    </div>
    @if (!horizontal() && seccion() === 'presupuestos' && panelAbierto() && elegidaId()) {
      <div
        class="fixed inset-0 z-40 bg-foreground/30"
        data-slot="velo-del-panel"
        aria-hidden="true"
        (click)="cerrarPanel()"
      ></div>
      <section
        #panelLateral
        role="region"
        tabindex="-1"
        class="fixed inset-y-0 end-0 z-50 w-[420px] max-w-full overflow-y-auto bg-card p-6 shadow-card outline-none"
        data-slot="panel-lateral"
        [attr.aria-label]="i18n.t('planning.tablet.budgets.detail')"
        (keydown.escape)="cerrarPanel()"
      >
        <app-plan-tableta-presupuesto-detalle [categoriaId]="elegidaId()" [conCierre]="true" (cerrar)="cerrarPanel()" />
      </section>
    }
  `,
  host: { class: 'block min-w-0', 'data-slot': 'planificacion-tableta' },
})
export class PlanningTabletaComponent {
  protected readonly presupuestos = inject(BudgetsFachada);
  protected readonly i18n = inject(I18nService);
  private readonly pantalla = inject(Pantalla);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panelLateral');
  protected readonly orientacion = this.pantalla.orientacion;
  protected readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  protected readonly seccion = signal<SeccionDelPlan>('presupuestos');
  protected readonly elegidaId = signal<string | null>(null);
  protected readonly panelAbierto = signal(false);
  protected readonly secciones = computed(() =>
    SECCIONES_DEL_PLAN.map((item) => ({ ...item, etiqueta: this.i18n.t(item.claveI18n) })),
  );
  protected readonly opciones = computed(() =>
    this.secciones().map((item) => ({ value: item.valor, label: item.etiqueta, icon: item.icono })),
  );

  constructor() {
    effect(() => {
      if (this.panelAbierto()) queueMicrotask(() => this.panel()?.nativeElement.focus({ preventScroll: true }));
    });
    effect(() => {
      const primera = this.presupuestos.filas()[0];
      if (this.horizontal() && !this.elegidaId() && primera) this.elegidaId.set(primera.categoria.id);
    });
  }

  protected elegir(fila: FilaDePresupuesto): void {
    this.elegidaId.set(fila.categoria.id);
    this.presupuestos.cancelar();
    if (!this.horizontal()) this.panelAbierto.set(true);
  }

  protected cerrarPanel(): void {
    this.panelAbierto.set(false);
    this.presupuestos.cancelar();
  }
}
