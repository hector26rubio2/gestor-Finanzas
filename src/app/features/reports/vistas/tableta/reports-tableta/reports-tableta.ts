import { Component } from '@angular/core';
import { ReportsUltraComponent } from '../../ultra/reports-ultra/reports-ultra';

@Component({
  selector: 'app-reports-tableta',
  imports: [ReportsUltraComponent],
  template: '<app-reports-ultra [compacto]="true" [tableta]="true" />',
  host: { class: 'block min-w-0', 'data-slot': 'reportes-tableta' },
})
export class ReportsTabletaComponent {}
