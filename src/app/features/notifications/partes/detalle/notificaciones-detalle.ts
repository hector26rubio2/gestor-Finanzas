import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { EmptyStateComponent } from '@ui/empty-state';
import { NotificationsFachada } from '../../notifications-fachada';
@Component({
  selector: 'fin-notificaciones-detalle',
  imports: [HlmButton, IconComponent, EmptyStateComponent],
  templateUrl: './notificaciones-detalle.html',
  host: { class: 'block min-w-0' },
})
export class NotificacionesDetalleComponent {
  readonly f = inject(NotificationsFachada);
}
