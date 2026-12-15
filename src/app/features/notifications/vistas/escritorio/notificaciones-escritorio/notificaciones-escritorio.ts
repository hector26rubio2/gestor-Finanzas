import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { NotificationsFachada } from '../../../notifications.fachada';
import { NotificacionesCategoriasComponent } from '../../../componentes/notificaciones-categorias/notificaciones-categorias';
import { NotificacionesLecturaComponent } from '../../../componentes/notificaciones-lectura/notificaciones-lectura';
import { NotificacionesListaAgrupadaComponent } from '../../../componentes/notificaciones-lista-agrupada/notificaciones-lista-agrupada';

@Component({
  selector: 'fin-notificaciones-escritorio',
  imports: [NotificacionesCategoriasComponent, NotificacionesLecturaComponent, NotificacionesListaAgrupadaComponent],
  template: `
    <div
      class="grid h-full min-h-0 min-w-0 grid-cols-[15rem_minmax(0,1fr)_26rem] grid-rows-[minmax(0,1fr)] items-stretch gap-5 ultra:grid-cols-[17rem_minmax(0,1fr)_32rem]"
    >
      <aside
        class="relative max-h-full self-stretch overflow-y-auto rounded-card bg-card p-3 shadow-card"
        data-slot="categorias-laterales"
        [attr.aria-label]="i18n.t('notifications.filter.label')"
      >
        <app-notificaciones-categorias />
      </aside>
      <app-notificaciones-lista-agrupada class="relative -m-1 h-full min-h-0 overflow-y-auto p-1" />
      <section
        role="region"
        class="relative max-h-full min-w-0 self-stretch overflow-y-auto rounded-card bg-card p-5 shadow-card"
        data-slot="lectura-persistente"
        [attr.aria-label]="i18n.t('notifications.tablet.reading')"
      >
        <app-notificaciones-lectura />
      </section>
    </div>
  `,
  host: { class: 'block h-full min-h-0 min-w-0', 'data-slot': 'notificaciones-escritorio' },
})
export class NotificacionesEscritorioComponent {
  protected readonly f = inject(NotificationsFachada);
  protected readonly i18n = inject(I18nService);
}
