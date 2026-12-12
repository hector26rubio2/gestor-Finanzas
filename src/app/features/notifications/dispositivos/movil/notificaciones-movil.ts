import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { HeaderActionsService, ponerAccionDeCabecera } from '@shared/header-actions.service';
import { NotificacionesListaComponent } from '../../partes/lista/notificaciones-lista';

@Component({
  selector: 'fin-notificaciones-movil',
  imports: [NotificacionesListaComponent],
  templateUrl: './notificaciones-movil.html',
  host: { class: 'block min-w-0', 'data-slot': 'notificaciones-movil' },
})
export class NotificacionesMovilComponent {
  private readonly acciones = inject(HeaderActionsService);
  private readonly i18n = inject(I18nService);

  constructor() {
    ponerAccionDeCabecera(() =>
      this.acciones.puedeMarcarTodas()
        ? {
            icono: 'check',
            etiqueta: this.i18n.t('workspace.actions.markAllRead'),
            ejecutar: () => this.acciones.readAll()?.(),
          }
        : null,
    );
  }
}
