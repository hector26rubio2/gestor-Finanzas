import { Component, computed, inject, isDevMode } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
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
    @switch (dispositivo()) {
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
  private readonly pantalla = inject(Pantalla);
  private readonly ruta = inject(ActivatedRoute, { optional: true });
  // La vista de demostracion no depende del ancho cambiante del panel del navegador.
  private readonly vistaLocalUltra = isDevMode() && this.ruta?.snapshot.queryParamMap.get('vista') === 'ultrawide';
  protected readonly dispositivo = computed(() => (this.vistaLocalUltra ? 'ultra' : this.pantalla.dispositivo()));
  private readonly fachada = inject(PlanningFachada);
}
