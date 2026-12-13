import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { NotificationsFachada } from '../../../notifications.fachada';
import { presentacionDeAviso } from '../../../dominio/notification-presentation';

@Component({
  selector: 'app-notificaciones-tableta-categorias',
  imports: [IconComponent],
  host: {
    class: 'grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-5',
    'data-slot': 'notificaciones-tableta-categorias',
  },
  template: `
    <section class="grid gap-1" data-tour="notificaciones-filtro">
      <h3 class="px-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {{ i18n.t('notifications.filter.label') }}
      </h3>
      <div
        role="radiogroup"
        class="grid grid-cols-[minmax(0,1fr)] gap-0.5"
        [attr.aria-label]="i18n.t('notifications.filter.label')"
      >
        @for (opcion of f.opciones(); track opcion.value) {
          <button
            type="button"
            role="radio"
            data-slot="opcion-de-estado"
            class="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-start text-base transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            [class.bg-accent]="f.filtro() === opcion.value"
            [class.font-semibold]="f.filtro() === opcion.value"
            [attr.aria-checked]="f.filtro() === opcion.value"
            (click)="f.cambiarFiltro(opcion.value)"
          >
            <span class="min-w-0 flex-1 py-1.5 leading-tight break-words">{{ opcion.label }}</span>
            <span class="text-sm text-muted-foreground tabular-nums">{{ opcion.total }}</span>
          </button>
        }
      </div>
    </section>
    <section class="grid gap-1">
      <h3 class="px-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {{ i18n.t('notifications.tablet.categories') }}
      </h3>
      <div
        role="radiogroup"
        class="grid grid-cols-[minmax(0,1fr)] gap-0.5"
        [attr.aria-label]="i18n.t('notifications.tablet.categories')"
      >
        <button
          type="button"
          role="radio"
          data-slot="opcion-de-categoria"
          class="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-start text-base transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          [class.bg-accent]="f.categoria() === 'all'"
          [class.font-semibold]="f.categoria() === 'all'"
          [attr.aria-checked]="f.categoria() === 'all'"
          (click)="f.elegirCategoria('all')"
        >
          <span class="min-w-0 flex-1 py-1.5 leading-tight break-words">{{
            i18n.t('notifications.category.all')
          }}</span>
        </button>
        @for (categoria of f.categorias(); track categoria.tipo) {
          <button
            type="button"
            role="radio"
            data-slot="opcion-de-categoria"
            class="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-start text-base transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            [class.bg-accent]="f.categoria() === categoria.tipo"
            [class.font-semibold]="f.categoria() === categoria.tipo"
            [attr.aria-checked]="f.categoria() === categoria.tipo"
            (click)="f.elegirCategoria(categoria.tipo)"
          >
            <fin-icon [name]="icono(categoria.tipo)" class="text-muted-foreground max-[1179.98px]:hidden" />
            <span class="min-w-0 flex-1 py-1.5 leading-tight break-words">{{
              i18n.t('notifications.category.' + categoria.tipo)
            }}</span>
            <span class="text-sm text-muted-foreground tabular-nums">{{ categoria.total }}</span>
          </button>
        }
      </div>
    </section>
  `,
})
export class NotificacionesTabletaCategoriasComponent {
  protected readonly f = inject(NotificationsFachada);
  protected readonly i18n = inject(I18nService);

  protected icono(tipo: Parameters<typeof presentacionDeAviso>[0]) {
    return presentacionDeAviso(tipo === 'general' ? '' : tipo).icono;
  }
}
