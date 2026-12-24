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
          [class.min-h-11]="movil()"
          data-testid="reintentar-avisos"
          (click)="f.reintentar()"
        >
          {{ i18n.t('notifications.retry') }}
        </button>
      </div>
    }
    @if (!movil() || !f.fallo() || f.grupos().length > 0 || f.cargando()) {
      <fin-zona-de-carga
        tipo="lista"
        [filas]="movil() ? 5 : 6"
        [cargando]="f.cargando()"
        [hayDatos]="f.grupos().length > 0"
      >
        <div class="grid gap-4">
          @for (grupo of f.grupos(); track grupo.clave) {
            <section
              data-tour="notificaciones-lista"
              class="grid gap-1"
              [attr.aria-labelledby]="(movil() ? 'notificaciones-' : 'notificaciones-tableta-') + grupo.clave"
            >
              <h2
                [id]="(movil() ? 'notificaciones-' : 'notificaciones-tableta-') + grupo.clave"
                class="text-xs font-semibold text-muted-foreground"
                [class]="movil() ? 'px-1' : 'px-3 tracking-wide uppercase'"
              >
                {{ grupo.titulo }}
              </h2>
              <ul
                class="grid divide-y divide-border"
                [class]="
                  movil()
                    ? 'overflow-hidden rounded-card bg-card shadow-card'
                    : plana()
                      ? ''
                      : 'rounded-card bg-card p-1 shadow-card'
                "
              >
                @for (n of grupo.elementos; track n.id) {
                  @let seleccionada = !movil() && f.seleccionada()?.id === n.id;
                  <li [attr.data-slot]="movil() ? 'aviso-movil' : null">
                    <button
                      type="button"
                      [attr.data-slot]="movil() ? null : 'aviso-tableta'"
                      class="flex w-full min-w-0 items-start text-start motion-safe:transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                      [class]="movil() ? 'min-h-14 gap-2.5 px-3 py-3' : 'min-h-16 gap-3 rounded-xl px-3 py-2.5'"
                      [class.bg-accent]="seleccionada"
                      [attr.aria-pressed]="movil() ? null : f.seleccionada()?.id === n.id"
                      (click)="movil() ? f.abrirAviso(n.id) : f.elegirEnLista(n.id)"
                    >
                      <span
                        class="relative grid size-10 flex-none place-items-center rounded-xl [--icon-size:18px]"
                        [class]="f.presentacion(n).tono"
                        aria-hidden="true"
                      >
                        <fin-icon [name]="f.icono(n)" />
                        @if (!n.read && !movil()) {
                          <span
                            data-slot="punto-no-leido"
                            class="absolute -end-1 -top-1 size-2.5 rounded-full bg-primary ring-2 ring-card"
                          ></span>
                        }
                      </span>
                      <span class="grid min-w-0 flex-1 gap-0.5">
                        <span class="flex min-w-0 items-baseline justify-between gap-x-3" [class.flex-wrap]="movil()">
                          <span
                            data-slot="titulo-de-aviso"
                            [class]="
                              (movil()
                                ? 'min-w-0 flex-1 line-clamp-2 text-sm [overflow-wrap:anywhere]'
                                : 'truncate text-base') +
                              (n.read
                                ? seleccionada
                                  ? ' font-medium text-foreground'
                                  : ' font-medium text-muted-foreground'
                                : ' font-semibold text-foreground')
                            "
                            >{{ n.title }}</span
                          >
                          <time
                            class="flex-none tabular-nums"
                            [class]="
                              (movil() ? 'text-xs' : 'text-sm') +
                              (seleccionada ? ' text-foreground' : ' text-muted-foreground')
                            "
                            [attr.datetime]="n.createdAt"
                            [hlmTooltip]="f.fechaCompleta(n) + ' · ' + f.cuando(n)"
                            >{{ f.hora(n) }}</time
                          >
                        </span>
                        <span
                          class="line-clamp-2 text-sm [overflow-wrap:anywhere]"
                          [class]="seleccionada ? 'text-foreground' : 'text-muted-foreground'"
                          >{{ n.detail }}</span
                        >
                        <span class="sr-only">{{
                          n.read ? i18n.t('notifications.state.read') : i18n.t('notifications.state.unread')
                        }}</span>
                      </span>
                      @if (movil() && !n.read) {
                        <span
                          aria-hidden="true"
                          data-slot="punto-no-leido"
                          class="mt-4 size-2.5 flex-none rounded-full bg-primary"
                        ></span>
                      }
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
          [destacado]="movil()"
          icon="notifications"
          [title]="i18n.t('notifications.empty.title')"
          [detail]="f.filtro() === 'unread' ? i18n.t('notifications.emptyUnread') : i18n.t('notifications.empty')"
        />
      </fin-zona-de-carga>
    }
  `,
})
export class NotificacionesListaAgrupadaComponent {
  protected readonly f = inject(NotificationsFachada);
  protected readonly i18n = inject(I18nService);
  readonly plana = input(false);
  readonly movil = input(false);
}
