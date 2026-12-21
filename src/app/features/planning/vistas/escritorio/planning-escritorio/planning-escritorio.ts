import { Component } from '@angular/core';
import { PlanningUltraComponent } from '../../ultra/planning-ultra/planning-ultra';

@Component({
  selector: 'app-planning-escritorio',
  imports: [PlanningUltraComponent],
  template: '<app-planning-ultra [compacto]="true" />',
  host: { class: 'block h-full min-h-0 min-w-0', 'data-slot': 'planificacion-escritorio' },
})
export class PlanningEscritorioComponent {}
