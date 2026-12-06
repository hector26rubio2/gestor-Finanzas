import { Component } from '@angular/core';
import { NotificacionesListaComponent } from '../../partes/lista/notificaciones-lista';
import { NotificacionesDetalleComponent } from '../../partes/detalle/notificaciones-detalle';

@Component({
  selector: 'fin-notificaciones-tableta',
  imports: [NotificacionesListaComponent, NotificacionesDetalleComponent],
  templateUrl: './notificaciones-tableta.html',
  host: { class: 'block min-w-0', 'data-slot': 'notificaciones-tableta' },
})
export class NotificacionesTabletaComponent {}
