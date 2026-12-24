import { Component, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { NotificationsFachada } from '../../../notifications.fachada';
import { NotificacionesBandejaComponent } from '../../../componentes/notificaciones-bandeja/notificaciones-bandeja';
import { NotificacionesCategoriasComponent } from '../../../componentes/notificaciones-categorias/notificaciones-categorias';
import { NotificacionesLecturaComponent } from '../../../componentes/notificaciones-lectura/notificaciones-lectura';

import { AvisosRelacionadosComponent } from '../../../componentes/avisos-relacionados/avisos-relacionados';

@Component({
  selector: 'fin-notificaciones-ultra',
  imports: [
    NotificacionesBandejaComponent,
    NotificacionesCategoriasComponent,
    NotificacionesLecturaComponent,
    AvisosRelacionadosComponent,
  ],
  template: `
    <div
      class="grid h-full min-h-0 min-w-0 grid-rows-[minmax(0,1fr)] items-stretch"
      [class]="
        compacto()
          ? 'grid-cols-[minmax(0,1.6fr)_minmax(20rem,1fr)] gap-3.5'
          : 'grid-cols-[clamp(13rem,12vw,17rem)_minmax(25rem,0.9fr)_minmax(28rem,1.15fr)_minmax(20rem,0.7fr)] gap-3.5'
      "
    >
      @if (!compacto()) {
        <aside
          class="relative min-h-0 max-h-full min-w-0 self-start overflow-y-auto rounded-card bg-card p-3 shadow-card"
          data-slot="categorias-laterales"
          [attr.aria-label]="i18n.t('notifications.filter.label')"
        >
          <app-notificaciones-categorias />
        </aside>
      }
      <fin-notificaciones-bandeja [conBarra]="compacto()">
        <header encabezado-bandeja class="flex min-h-14 shrink-0 items-center justify-between gap-3 px-4">
          <h2 class="text-base font-bold">{{ i18n.t('notifications.filter.' + f.filtro()) }}</h2>
          <span class="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-primary tabular-nums">{{
            f.totalFiltradas()
          }}</span>
        </header>
      </fin-notificaciones-bandeja>
      <section
        role="region"
        class="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-card bg-card shadow-card"
        data-slot="lectura-persistente"
        [attr.aria-label]="i18n.t('notifications.tablet.reading')"
      >
        <h2 class="flex min-h-14 shrink-0 items-center px-5 text-base font-bold">
          {{ i18n.t('notifications.tablet.reading') }}
        </h2>
        <app-notificaciones-lectura
          class="min-h-0 flex-1 overflow-y-auto p-5 2xl:px-7"
          [conRelacionados]="compacto()"
        />
      </section>
      @if (!compacto()) {
        <fin-avisos-relacionados
          class="block min-h-0 min-w-0 self-start rounded-card bg-card p-4 shadow-card max-h-full overflow-y-auto"
        />
      }
    </div>
  `,
  host: {
    class: 'block h-full min-h-0 min-w-0 flex-1',
    '[attr.data-slot]': "compacto() ? 'notificaciones-vista-compacta' : 'notificaciones-ultra'",
  },
})
export class NotificacionesUltraComponent {
  readonly compacto = input(false);
  protected readonly i18n = inject(I18nService);
  protected readonly f = inject(NotificationsFachada);
}
