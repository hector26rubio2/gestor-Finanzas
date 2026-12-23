import { Component, computed, inject, input, output } from '@angular/core';
import { Router } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { EmptyStateComponent } from '@ui/empty-state';
import { IconComponent } from '@ui/icon';
import { NotificationsFachada } from '../../notifications.fachada';
import { tipoDeAviso } from '../../dominio/notification-presentation';

@Component({
  selector: 'app-notificaciones-lectura',
  imports: [EmptyStateComponent, HlmButton, IconComponent],
  host: { class: 'grid min-w-0 content-start gap-5', 'data-slot': 'notificaciones-lectura' },
  template: `
    @if (actual(); as n) {
      <article class="grid gap-5" data-slot="aviso-detalle" aria-live="polite">
        <header class="flex items-center gap-3">
          <span
            class="grid size-12 flex-none place-items-center rounded-xl [--icon-size:22px]"
            [class]="presentacion()?.tono"
            aria-hidden="true"
            ><fin-icon [name]="f.icono(n)"
          /></span>
          <span
            class="rounded-full px-3 py-1 text-sm font-semibold"
            [class]="n.read ? 'bg-muted text-muted-foreground' : 'bg-accent text-primary'"
            >{{ i18n.t(n.read ? 'notifications.state.read' : 'notifications.state.unread') }}</span
          >
          @if (conCierre()) {
            <button
              hlmBtn
              variant="ghost"
              type="button"
              class="ms-auto size-11 flex-none p-0"
              data-slot="cerrar-panel"
              [attr.aria-label]="i18n.t('overlay.close')"
              (click)="cerrar.emit()"
            >
              <fin-icon name="close" />
            </button>
          }
        </header>
        <div class="grid gap-1">
          <h2 class="text-xl font-bold break-words">{{ n.title }}</h2>
          <time class="text-sm text-muted-foreground" [attr.datetime]="n.createdAt">{{ f.fechaCompleta(n) }}</time>
        </div>
        <p class="text-base leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{{ n.detail }}</p>
        <div class="flex flex-wrap gap-2" data-slot="acciones-del-aviso">
          @if (etiquetaDeOrigen(); as etiqueta) {
            <button hlmBtn type="button" class="min-h-11" data-slot="ir-al-origen" (click)="irAlOrigen()">
              {{ etiqueta }}
            </button>
          }
          @if (f.puedeMarcar) {
            <button
              hlmBtn
              variant="outline"
              type="button"
              class="min-h-11"
              data-slot="cambiar-lectura"
              [attr.aria-disabled]="f.marcando().has(n.id) || null"
              [attr.aria-label]="
                i18n.t(n.read ? 'notifications.markUnreadButton' : 'notifications.markReadButton') + ': ' + n.title
              "
              (click)="n.read ? f.marcarNoLeida(n.id, $event) : f.mark(n.id, $event)"
            >
              <fin-icon [name]="n.read ? 'undo' : 'check'" />
              {{ i18n.t(n.read ? 'notifications.markUnreadButton' : 'notifications.markReadButton') }}
            </button>
          }
        </div>
        @if (conRelacionados() && f.relacionados().length) {
          <section class="grid gap-2 border-t border-border pt-4" data-slot="avisos-relacionados">
            <h3 class="text-sm font-semibold text-muted-foreground">{{ i18n.t('notifications.related') }}</h3>
            <ul class="grid gap-1">
              @for (otro of f.relacionados(); track otro.id) {
                <li>
                  <button
                    type="button"
                    class="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-start hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring"
                    (click)="f.elegirRelacionado(otro.id)"
                  >
                    <span
                      class="grid size-8 flex-none place-items-center rounded-lg [--icon-size:16px]"
                      [class]="f.presentacion(otro).tono"
                      aria-hidden="true"
                      ><fin-icon [name]="f.icono(otro)"
                    /></span>
                    <span class="min-w-0 flex-1 truncate text-sm">{{ otro.title }}</span>
                    <time
                      class="flex-none text-xs text-muted-foreground tabular-nums"
                      [attr.datetime]="otro.createdAt"
                      >{{ f.hora(otro) }}</time
                    >
                  </button>
                </li>
              }
            </ul>
          </section>
        }
      </article>
    } @else {
      <fin-empty icon="notifications" [title]="i18n.t('notifications.tablet.pick')" [detail]="''" />
    }
  `,
})
export class NotificacionesLecturaComponent {
  protected readonly f = inject(NotificationsFachada);
  protected readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  readonly conCierre = input(false);
  readonly conRelacionados = input(false);
  readonly cerrar = output<void>();
  protected readonly actual = computed(() => this.f.seleccionada());
  protected readonly presentacion = computed(() => {
    const n = this.actual();
    return n ? this.f.presentacion(n) : null;
  });
  protected readonly etiquetaDeOrigen = computed(() => {
    const n = this.actual();
    return n && this.presentacion()?.ruta ? this.i18n.t(`notifications.origin.${tipoDeAviso(n.kind)}`) : null;
  });

  protected irAlOrigen(): void {
    const ruta = this.presentacion()?.ruta;
    if (!ruta) return;
    this.cerrar.emit();
    void this.router.navigateByUrl(ruta);
  }
}
