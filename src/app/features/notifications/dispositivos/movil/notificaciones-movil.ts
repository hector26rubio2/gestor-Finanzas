import { Component } from '@angular/core';
import { NotificacionesListaComponent } from '../../partes/lista/notificaciones-lista';

@Component({
  selector: 'fin-notificaciones-movil',
  imports: [NotificacionesListaComponent],
  templateUrl: './notificaciones-movil.html',
  host: { class: 'block min-w-0', 'data-slot': 'notificaciones-movil' },
})
export class NotificacionesMovilComponent {}
