import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { EmptyStateComponent } from '@ui/empty-state';
import { IconComponent } from '@ui/icon';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { NotificationsFachada } from '../../notifications.fachada';

@Component({
  selector: 'app-notificaciones-lista-agrupada',
  imports: [HlmTooltip, EmptyStateComponent, HlmButton, IconComponent, ZonaDeCargaComponent],
  host: { class: 'block min-w-0', 'data-slot': 'notificaciones-lista-agrupada' },
  template: `
    @if (f.fallo()) {
      <div
        role="alert"
        data-testid="error-de-avisos"
        class="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-card border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm"
      >
        <span>{{ i18n.t('notifications.loadError') }}</span>
        <button
          hlmBtn
          variant="outline"
          size="sm"
          type="button"
          data-testid="reintentar-avisos"
          (click)="f.reintentar()"
        >
          {{ i18n.t('notifications.retry') }}
        </button>
      </div>
    }
    <fin-zona-de-carga tipo="lista" [filas]="6" [cargando]="f.cargando()" [hayDatos]="f.grupos().length > 0">
      <div class="grid gap-4">
        @for (grupo of f.grupos(); track grupo.clave) {
          <section
            data-tour="notificaciones-lista"
            class="grid gap-1"
            [attr.aria-labelledby]="'notificaciones-tableta-' + grupo.clave"
          >
            <h2
              [id]="'notificaciones-tableta-' + grupo.clave"
              class="px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
            >
              {{ grupo.titulo }}
            </h2>
            <ul class="grid divide-y divide-border" [class]="plana() ? '' : 'rounded-card bg-card p-1 shadow-card'">
              @for (n of grupo.elementos; track n.id) {
                <li>
                  <button
                    type="button"
                    data-slot="aviso-tableta"
                    class="flex min-h-16 w-full items-start gap-3 rounded-xl px-3 py-2.5 text-start transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                    [class.bg-accent]="f.seleccionada()?.id === n.id"
                    [attr.aria-pressed]="f.seleccionada()?.id === n.id"
                    (click)="f.elegirEnLista(n.id)"
                  >
                    <span
                      class="relative grid size-10 flex-none place-items-center rounded-xl [--icon-size:18px]"
                      [class]="f.presentacion(n).tono"
                      aria-hidden="true"
                    >
                      <fin-icon [name]="f.icono(n)" />
                      @if (!n.read) {
                        <span
                          data-slot="punto-no-leido"
                          class="absolute -end-1 -top-1 size-2.5 rounded-full bg-primary ring-2 ring-card"
                        ></span>
                      }
                    </span>
                    <span class="grid min-w-0 flex-1 gap-0.5">
                      <span class="flex items-baseline justify-between gap-x-3">
                        <span
                          data-slot="titulo-de-aviso"
                          class="truncate text-base"
                          [class]="n.read ? 'font-medium text-muted-foreground' : 'font-semibold text-foreground'"
                          >{{ n.title }}</span
                        >
                        <time
                          class="flex-none text-sm text-muted-foreground tabular-nums"
                          [attr.datetime]="n.createdAt"
                          [hlmTooltip]="f.fechaCompleta(n) + ' · ' + f.cuando(n)"
                          >{{ f.hora(n) }}</time
                        >
                      </span>
                      <span class="line-clamp-2 text-sm text-muted-foreground [overflow-wrap:anywhere]">{{
                        n.detail
                      }}</span>
                      <span class="sr-only">{{
                        n.read ? i18n.t('notifications.state.read') : i18n.t('notifications.state.unread')
                      }}</span>
                    </span>
                  </button>
                </li>
              }
            </ul>
          </section>
        }
        @if (f.restantes() > 0) {
          <button
            hlmBtn
            variant="outline"
            type="button"
            class="min-h-11 justify-self-center"
            data-testid="mostrar-mas-avisos"
            (click)="f.mostrarMas()"
          >
            {{ i18n.t('notifications.showMore', { n: f.restantes() }) }}
          </button>
        }
      </div>
      <fin-empty
        finVacio
        icon="notifications"
        [title]="i18n.t('notifications.empty.title')"
        [detail]="f.filtro() === 'unread' ? i18n.t('notifications.emptyUnread') : i18n.t('notifications.empty')"
      />
    </fin-zona-de-carga>
  `,
})
export class NotificacionesListaAgrupadaComponent {
  protected readonly f = inject(NotificationsFachada);
  protected readonly i18n = inject(I18nService);
  readonly plana = input(false);
}
