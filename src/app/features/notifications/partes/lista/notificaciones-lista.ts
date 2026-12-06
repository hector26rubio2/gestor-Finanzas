import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { IconComponent } from '@ui/icon';
import { EmptyStateComponent } from '@ui/empty-state';
import { SegmentedComponent } from '@ui/segmented';
import { NotificationsFachada } from '../../notifications-fachada';
@Component({
  selector: 'fin-notificaciones-lista',
  imports: [HlmButton, ZonaDeCargaComponent, IconComponent, EmptyStateComponent, SegmentedComponent],
  templateUrl: './notificaciones-lista.html',
  styles:
    '.notification-dot{position:absolute;top:1rem;left:.35rem;width:.45rem;height:.45rem;border-radius:999px;background:var(--accent)}',
  host: { class: 'block min-w-0' },
})
export class NotificacionesListaComponent {
  readonly f = inject(NotificationsFachada);
  readonly i18n = this.f.i18n;
  readonly resumida = input(false);
}
