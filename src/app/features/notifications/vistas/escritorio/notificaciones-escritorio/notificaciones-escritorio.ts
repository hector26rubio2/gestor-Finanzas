import { Component } from '@angular/core';
import { NotificacionesUltraComponent } from '../../ultra/notificaciones-ultra/notificaciones-ultra';

@Component({
  selector: 'fin-notificaciones-escritorio',
  imports: [NotificacionesUltraComponent],
  template: '<fin-notificaciones-ultra [compacto]="true" />',
  host: { class: 'block h-full min-h-0 min-w-0 flex-1', 'data-slot': 'notificaciones-escritorio' },
})
export class NotificacionesEscritorioComponent {}
