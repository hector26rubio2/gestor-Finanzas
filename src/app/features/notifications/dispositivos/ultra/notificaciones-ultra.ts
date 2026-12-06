import { Component, inject } from '@angular/core';
import { NotificacionesListaComponent } from '../../partes/lista/notificaciones-lista';
import { NotificacionesDetalleComponent } from '../../partes/detalle/notificaciones-detalle';
import { HlmButton } from '@spartan-ng/helm/button';
import { NotificationsFachada } from '../../notifications-fachada';
@Component({
  selector: 'fin-notificaciones-ultra',
  imports: [NotificacionesListaComponent, NotificacionesDetalleComponent, HlmButton],
  templateUrl: './notificaciones-ultra.html',
  host: { class: 'block min-w-0', 'data-slot': 'notificaciones-ultra' },
})
export class NotificacionesUltraComponent {
  readonly f = inject(NotificationsFachada);
}
