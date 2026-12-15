import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { NotificacionesBandejaComponent } from '../../../componentes/notificaciones-bandeja/notificaciones-bandeja';
import { NotificacionesCategoriasComponent } from '../../../componentes/notificaciones-categorias/notificaciones-categorias';
import { NotificacionesLecturaComponent } from '../../../componentes/notificaciones-lectura/notificaciones-lectura';

@Component({
  selector: 'fin-notificaciones-ultra',
  imports: [NotificacionesBandejaComponent, NotificacionesCategoriasComponent, NotificacionesLecturaComponent],
  template: `
    <div
      class="grid h-full min-h-0 min-w-0 grid-cols-[17rem_minmax(0,1.15fr)_minmax(28rem,1fr)] grid-rows-[minmax(0,1fr)] items-stretch gap-4"
    >
      <aside
        class="relative min-w-0 self-start overflow-y-auto rounded-card border border-border bg-card p-3 shadow-card"
        data-slot="categorias-laterales"
        [attr.aria-label]="i18n.t('notifications.filter.label')"
      >
        <app-notificaciones-categorias />
      </aside>
      <fin-notificaciones-bandeja />
      <section
        role="region"
        class="relative min-w-0 overflow-y-auto rounded-card border border-border bg-card p-5 shadow-card"
        data-slot="lectura-persistente"
        [attr.aria-label]="i18n.t('notifications.tablet.reading')"
      >
        <app-notificaciones-lectura [conRelacionados]="true" />
      </section>
    </div>
  `,
  host: { class: 'block h-full min-h-0 min-w-0 flex-1', 'data-slot': 'notificaciones-ultra' },
})
export class NotificacionesUltraComponent {
  protected readonly i18n = inject(I18nService);
}
