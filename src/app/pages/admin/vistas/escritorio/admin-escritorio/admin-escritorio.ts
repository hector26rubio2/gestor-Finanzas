import { Component } from '@angular/core';
import { AdminUltraComponent } from '../../ultra/admin-ultra/admin-ultra';

@Component({
  selector: 'app-admin-escritorio',
  imports: [AdminUltraComponent],
  template: '<app-admin-ultra [compacto]="true" />',
  host: {
    class: 'flex min-h-0 min-w-0 flex-col',
    'data-slot': 'admin-escritorio',
    'data-page': 'admin',
    'data-columnas-fijas': '',
  },
})
export class AdminEscritorioComponent {}
