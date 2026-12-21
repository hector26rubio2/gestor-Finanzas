import { Component, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { NotificationsFachada } from '../../../notifications.fachada';
import { NotificacionesBandejaComponent } from '../../../componentes/notificaciones-bandeja/notificaciones-bandeja';
import { NotificacionesCategoriasComponent } from '../../../componentes/notificaciones-categorias/notificaciones-categorias';
import { NotificacionesLecturaComponent } from '../../../componentes/notificaciones-lectura/notificaciones-lectura';

@Component({
  selector: 'fin-notificaciones-ultra',
  imports: [NotificacionesBandejaComponent, NotificacionesCategoriasComponent, NotificacionesLecturaComponent],
  template: `
    <div
      class="grid h-full min-h-0 min-w-0 grid-rows-[minmax(0,1fr)] items-stretch"
      [class]="
        compacto()
          ? 'grid-cols-[minmax(10rem,17%)_minmax(0,1fr)_minmax(0,1.12fr)] gap-3'
          : 'grid-cols-[clamp(13rem,12vw,17rem)_minmax(25rem,0.9fr)_minmax(28rem,1.15fr)] gap-5'
      "
    >
      <aside
        class="relative min-h-0 max-h-full min-w-0 self-start overflow-y-auto rounded-card border border-border bg-card p-3 shadow-card"
        data-slot="categorias-laterales"
        [attr.aria-label]="i18n.t('notifications.filter.label')"
      >
        <app-notificaciones-categorias />
      </aside>
      <fin-notificaciones-bandeja>
        <header
          encabezado-bandeja
          class="flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-4"
        >
          <h2 class="text-sm font-semibold">{{ i18n.t('notifications.filter.' + f.filtro()) }}</h2>
          <span class="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground tabular-nums">{{
            f.totalFiltradas()
          }}</span>
        </header>
      </fin-notificaciones-bandeja>
      <section
        role="region"
        class="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-card border border-border bg-card shadow-card"
        data-slot="lectura-persistente"
        [attr.aria-label]="i18n.t('notifications.tablet.reading')"
      >
        <h2 class="flex min-h-14 shrink-0 items-center border-b border-border px-5 text-sm font-semibold">
          {{ i18n.t('notifications.tablet.reading') }}
        </h2>
        <app-notificaciones-lectura class="min-h-0 flex-1 overflow-y-auto p-5 2xl:px-7" [conRelacionados]="true" />
      </section>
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
