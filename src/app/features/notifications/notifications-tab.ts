import { Component, forwardRef, inject } from '@angular/core';
import { Pantalla } from '@ui/pantalla';
import { NotificationsFachada } from './notifications-fachada';
export { ICONO_POR_TIPO, TAMANO_DE_PAGINA_DE_AVISOS } from './notifications-fachada';
import { NotificacionesMovilComponent } from './dispositivos/movil/notificaciones-movil';
import { NotificacionesTabletaComponent } from './dispositivos/tableta/notificaciones-tableta';
import { NotificacionesEscritorioComponent } from './dispositivos/escritorio/notificaciones-escritorio';
import { NotificacionesUltraComponent } from './dispositivos/ultra/notificaciones-ultra';
@Component({
  selector: 'app-notifications-tab',
  imports: [
    NotificacionesMovilComponent,
    NotificacionesTabletaComponent,
    NotificacionesEscritorioComponent,
    NotificacionesUltraComponent,
  ],
  providers: [{ provide: NotificationsFachada, useExisting: forwardRef(() => NotificationsTabComponent) }],
  templateUrl: './notifications-tab.html',
  host: { class: 'block min-w-0' },
})
export class NotificationsTabComponent extends NotificationsFachada {
  protected readonly pantalla = inject(Pantalla);
}
