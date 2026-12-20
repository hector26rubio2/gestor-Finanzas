import { Component, input } from '@angular/core';
import { NotificacionesBarraComponent } from '../notificaciones-barra/notificaciones-barra';
import { NotificacionesListaAgrupadaComponent } from '../notificaciones-lista-agrupada/notificaciones-lista-agrupada';

@Component({
  selector: 'fin-notificaciones-bandeja',
  imports: [NotificacionesBarraComponent, NotificacionesListaAgrupadaComponent],
  host: {
    class: 'flex min-h-0 min-w-0 flex-col overflow-hidden rounded-card border border-border bg-card shadow-card',
    'data-slot': 'bandeja-de-avisos',
  },
  template: `
    <ng-content select="[encabezado-bandeja]" />
    @if (conBarra()) {
      <fin-notificaciones-barra class="shrink-0 border-b border-border p-3" />
    }
    <app-notificaciones-lista-agrupada class="min-h-0 flex-1 overflow-y-auto p-3" [plana]="true" />
  `,
})
export class NotificacionesBandejaComponent {
  readonly conBarra = input(false);
}
