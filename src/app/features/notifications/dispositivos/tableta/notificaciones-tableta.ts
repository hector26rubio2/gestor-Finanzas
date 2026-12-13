import { Component, computed, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { HeaderActionsService, ponerAccionDeCabecera } from '@shared/header-actions.service';
import { HojaComponent } from '@ui/hoja';
import { Pantalla } from '@ui/pantalla';
import { NotificationsFachada } from '../../notifications-fachada';
import { NotificacionesListaComponent } from '../../partes/lista/notificaciones-lista';
import { NotificacionesDetalleComponent } from '../../partes/detalle/notificaciones-detalle';

@Component({
  selector: 'fin-notificaciones-tableta',
  imports: [NotificacionesListaComponent, NotificacionesDetalleComponent, HojaComponent],
  templateUrl: './notificaciones-tableta.html',
  host: { class: 'block min-w-0', 'data-slot': 'notificaciones-tableta' },
})
export class NotificacionesTabletaComponent {
  private readonly acciones = inject(HeaderActionsService);
  private readonly pantalla = inject(Pantalla);
  protected readonly i18n = inject(I18nService);
  protected readonly f = inject(NotificationsFachada);
  protected readonly horizontal = computed(() => this.pantalla.tamano() === 'amplio');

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
