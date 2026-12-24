import { Component, inject, input } from '@angular/core';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { PlanningFachada } from '../../planning.fachada';
import { PlanPresupuestoDetalleComponent } from '../plan-presupuesto-detalle/plan-presupuesto-detalle';
import { PlanPresupuestosComponent } from '../plan-presupuestos/plan-presupuestos';

@Component({
  selector: 'fin-limites-del-plan',
  imports: [PlanPresupuestoDetalleComponent, PlanPresupuestosComponent, SheetPanelComponent],
  host: { class: 'block min-w-0', 'data-slot': 'panel-presupuestos' },
  template: `
    @if (alLado()) {
      <div class="grid min-w-0 min-[1000px]:grid-cols-[minmax(0,1fr)_minmax(17rem,21rem)] items-start gap-3.5">
        <fin-plan-presupuestos [seleccionadaId]="f.presupuestoElegidoId()" (elegir)="f.elegirPresupuesto($event)" />
        <fin-plan-presupuesto-detalle
          class="rounded-card bg-card p-4 shadow-card"
          [categoriaId]="f.presupuestoElegidoId()"
        />
      </div>
    } @else {
      <fin-plan-presupuestos [seleccionadaId]="f.presupuestoElegidoId()" (elegir)="f.elegirPresupuesto($event)" />
      <fin-sheet-panel
        [open]="f.panelDePresupuestoAbierto()"
        [title]="f.i18n.t('planning.tablet.budgets.detail')"
        (closed)="f.cerrarPanelDePresupuesto()"
      >
        <fin-plan-presupuesto-detalle [categoriaId]="f.presupuestoElegidoId()" />
      </fin-sheet-panel>
    }
  `,
})
export class LimitesDelPlanComponent {
  readonly alLado = input(true);
  protected readonly f = inject(PlanningFachada);
}
