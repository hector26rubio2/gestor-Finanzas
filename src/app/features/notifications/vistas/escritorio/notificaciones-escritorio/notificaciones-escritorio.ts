import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { NotificacionesBandejaComponent } from '../../../componentes/notificaciones-bandeja/notificaciones-bandeja';
import { NotificacionesLecturaComponent } from '../../../componentes/notificaciones-lectura/notificaciones-lectura';

@Component({
  selector: 'fin-notificaciones-escritorio',
  imports: [NotificacionesBandejaComponent, NotificacionesLecturaComponent],
  template: `
    <div
      class="grid h-full min-h-0 min-w-0 grid-cols-[minmax(0,1.15fr)_minmax(24rem,1fr)] grid-rows-[minmax(0,1fr)] items-stretch gap-4"
    >
      <fin-notificaciones-bandeja [conBarra]="true" />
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
  host: { class: 'block h-full min-h-0 min-w-0 flex-1', 'data-slot': 'notificaciones-escritorio' },
})
export class NotificacionesEscritorioComponent {
  protected readonly i18n = inject(I18nService);
}
