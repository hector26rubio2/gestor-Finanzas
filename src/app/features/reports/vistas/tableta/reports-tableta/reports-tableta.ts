import { Component } from '@angular/core';
import { ReportsUltraComponent } from '../../ultra/reports-ultra/reports-ultra';

@Component({
  selector: 'app-reports-tableta',
  imports: [ReportsUltraComponent],
  template: '<app-reports-ultra [compacto]="true" [tableta]="true" />',
  host: { class: 'block h-[max(560px,calc(100dvh-6rem))] min-h-0 min-w-0', 'data-slot': 'reportes-tableta' },
})
export class ReportsTabletaComponent {}
