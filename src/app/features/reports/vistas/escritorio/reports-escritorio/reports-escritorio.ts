import { Component } from '@angular/core';
import { ReportsUltraComponent } from '../../ultra/reports-ultra/reports-ultra';

@Component({
  selector: 'app-reports-escritorio',
  imports: [ReportsUltraComponent],
  template: '<app-reports-ultra [compacto]="true" />',
  host: { class: 'block h-full min-h-0 min-w-0', 'data-slot': 'reportes-escritorio' },
})
export class ReportsEscritorioComponent {}
