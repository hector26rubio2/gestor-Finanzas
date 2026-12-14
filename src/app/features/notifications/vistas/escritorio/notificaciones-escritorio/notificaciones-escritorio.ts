import { Component } from '@angular/core';
import { NotificacionesListaComponent } from '../../../componentes/notificaciones-lista/notificaciones-lista';
import { NotificacionesDetalleComponent } from '../../../componentes/notificaciones-detalle/notificaciones-detalle';

@Component({
  selector: 'fin-notificaciones-escritorio',
  imports: [NotificacionesListaComponent, NotificacionesDetalleComponent],
  templateUrl: './notificaciones-escritorio.html',
  host: { class: 'block min-w-0', 'data-slot': 'notificaciones-escritorio' },
})
export class NotificacionesEscritorioComponent {}
