import { Component, inject } from '@angular/core';
import { BudgetsFachada } from '@features/budgets/budgets-fachada';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { Pantalla } from '@ui/pantalla';
import { PlanningEscritorioComponent } from './dispositivos/planning-escritorio';
import { PlanningMovilComponent } from './dispositivos/planning-movil';
import { PlanningTabletaComponent } from './dispositivos/planning-tableta';
import { PlanningUltraComponent } from './dispositivos/planning-ultra';
import { PlanningFachada } from './planning-fachada';
import { SimuladorDePlanificacion } from './simulador';

@Component({
  selector: 'app-planning-tab',
  imports: [PlanningMovilComponent, PlanningTabletaComponent, PlanningEscritorioComponent, PlanningUltraComponent],
  providers: [SimuladorDePlanificacion, PlanningFachada, BudgetsFachada],
  template: `
    @switch (pantalla.dispositivo()) {
      @case ('movil') {
        @defer (on immediate) {
          <app-planning-movil />
        }
      }
      @case ('tableta') {
        @defer (on immediate) {
          <app-planning-tableta />
        }
      }
      @case ('escritorio') {
        @defer (on immediate) {
          <app-planning-escritorio />
        }
      }
      @case ('ultra') {
        @defer (on immediate) {
          <app-planning-ultra />
        }
      }
    }
  `,
  host: { class: `${TAB_PAGE_HOST_CLASS} overflow-y-auto` },
})
export class PlanningTabComponent {
  protected readonly pantalla = inject(Pantalla);
  private readonly fachada = inject(PlanningFachada);
  private readonly presupuestos = inject(BudgetsFachada);
}
