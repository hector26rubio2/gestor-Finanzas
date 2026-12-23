import { Component, input } from '@angular/core';
import { NotificacionesBarraComponent } from '../notificaciones-barra/notificaciones-barra';
import { NotificacionesListaAgrupadaComponent } from '../notificaciones-lista-agrupada/notificaciones-lista-agrupada';

@Component({
  selector: 'fin-notificaciones-lista',
  imports: [NotificacionesBarraComponent, NotificacionesListaAgrupadaComponent],
  templateUrl: './notificaciones-lista.html',
  host: { class: 'block min-w-0' },
})
export class NotificacionesListaComponent {
  readonly movil = input(false);
}
