import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { HojaComponent } from '@ui/hoja';
import { NotificationsFachada } from '../../../notifications.fachada';
import { NotificacionesDetalleComponent } from '../../../componentes/notificaciones-detalle/notificaciones-detalle';
import { NotificacionesListaComponent } from '../../../componentes/notificaciones-lista/notificaciones-lista';

@Component({
  selector: 'fin-notificaciones-movil',
  imports: [NotificacionesListaComponent, NotificacionesDetalleComponent, HojaComponent],
  templateUrl: './notificaciones-movil.html',
  host: { class: 'block min-w-0', 'data-slot': 'notificaciones-movil' },
})
export class NotificacionesMovilComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly f = inject(NotificationsFachada);

  protected alCambiarHoja(abierta: boolean): void {
    if (!abierta) this.f.cerrarAviso();
  }
}
