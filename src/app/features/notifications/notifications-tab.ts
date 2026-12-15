import { Component, OnInit, inject } from '@angular/core';
import { Pantalla } from '@ui/pantalla';
import { NotificationsFachada } from './notifications.fachada';
import { NotificacionesMovilComponent } from './vistas/movil/notificaciones-movil/notificaciones-movil';
import { NotificacionesTabletaComponent } from './vistas/tableta/notificaciones-tableta/notificaciones-tableta';
import { NotificacionesEscritorioComponent } from './vistas/escritorio/notificaciones-escritorio/notificaciones-escritorio';
import { NotificacionesUltraComponent } from './vistas/ultra/notificaciones-ultra/notificaciones-ultra';

@Component({
  selector: 'app-notifications-tab',
  imports: [
    NotificacionesMovilComponent,
    NotificacionesTabletaComponent,
    NotificacionesEscritorioComponent,
    NotificacionesUltraComponent,
  ],
  providers: [NotificationsFachada],
  templateUrl: './notifications-tab.html',
  host: { class: 'flex min-h-0 min-w-0 flex-col' },
})
export class NotificationsTabComponent implements OnInit {
  private readonly fachada = inject(NotificationsFachada);

  ngOnInit(): void {
    this.fachada.ngOnInit();
  }

  protected readonly pantalla = inject(Pantalla);
}
