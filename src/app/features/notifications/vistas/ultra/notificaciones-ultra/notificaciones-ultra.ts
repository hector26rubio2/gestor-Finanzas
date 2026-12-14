import { Component } from '@angular/core';
import { NotificacionesEscritorioComponent } from '../../escritorio/notificaciones-escritorio/notificaciones-escritorio';

@Component({
  selector: 'fin-notificaciones-ultra',
  imports: [NotificacionesEscritorioComponent],
  template: `<fin-notificaciones-escritorio class="max-w-[110rem]" />`,
  host: { class: 'block h-full min-h-0 min-w-0', 'data-slot': 'notificaciones-ultra' },
})
export class NotificacionesUltraComponent {}
