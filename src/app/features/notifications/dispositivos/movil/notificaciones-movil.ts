import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { HeaderActionsService, ponerAccionDeCabecera } from '@shared/header-actions.service';
import { HojaComponent } from '@ui/hoja';
import { NotificationsFachada } from '../../notifications-fachada';
import { NotificacionesDetalleComponent } from '../../partes/detalle/notificaciones-detalle';
import { NotificacionesListaComponent } from '../../partes/lista/notificaciones-lista';

@Component({
  selector: 'fin-notificaciones-movil',
  imports: [NotificacionesListaComponent, NotificacionesDetalleComponent, HojaComponent],
  templateUrl: './notificaciones-movil.html',
  host: { class: 'block min-w-0', 'data-slot': 'notificaciones-movil' },
})
export class NotificacionesMovilComponent {
  private readonly acciones = inject(HeaderActionsService);
  protected readonly i18n = inject(I18nService);
  protected readonly f = inject(NotificationsFachada);

  constructor() {
    ponerAccionDeCabecera(() =>
      this.acciones.puedeMarcarTodas()
        ? {
            icono: 'more',
            etiqueta: this.i18n.t('notifications.options'),
            ejecutar: () => undefined,
            opciones: [
              {
                icono: 'check',
                etiqueta: this.i18n.t('notifications.markAll'),
                ejecutar: () => this.acciones.readAll()?.(),
              },
            ],
          }
        : null,
    );
  }

  protected alCambiarHoja(abierta: boolean): void {
    if (!abierta) this.f.cerrarAviso();
  }
}
