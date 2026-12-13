import { Component, inject } from '@angular/core';
import { BudgetsFachada } from '@features/budgets/budgets-fachada';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { Pantalla } from '@ui/pantalla';
import { PlanningEscritorioComponent } from './vistas/escritorio/planning-escritorio/planning-escritorio';
import { PlanningMovilComponent } from './vistas/movil/planning-movil/planning-movil';
import { PlanningTabletaComponent } from './vistas/tableta/planning-tableta/planning-tableta';
import { PlanningUltraComponent } from './vistas/ultra/planning-ultra/planning-ultra';
import { PlanningFachada } from './planning.fachada';

@Component({
  selector: 'app-planning-tab',
  imports: [PlanningMovilComponent, PlanningTabletaComponent, PlanningEscritorioComponent, PlanningUltraComponent],
  providers: [PlanningFachada, BudgetsFachada],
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
}
