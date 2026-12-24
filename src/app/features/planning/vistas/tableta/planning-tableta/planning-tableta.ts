import { Component, inject } from '@angular/core';
import { PlanningFachada } from '../../../planning.fachada';
import { PlanningUltraComponent } from '../../ultra/planning-ultra/planning-ultra';

@Component({
  selector: 'app-planning-tableta',
  imports: [PlanningUltraComponent],
  template: '<app-planning-ultra [compacto]="true" [orientacionTableta]="f.orientacion()" />',
  host: {
    class: 'block min-w-0',
    'data-slot': 'planificacion-tableta',
    '[attr.data-orientacion]': 'f.orientacion()',
  },
})
export class PlanningTabletaComponent {
  protected readonly f = inject(PlanningFachada);
}
