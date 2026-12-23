import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { NotificationsFachada } from '../../../notifications.fachada';
import { NotificacionesCategoriasComponent } from '../../../componentes/notificaciones-categorias/notificaciones-categorias';
import { NotificacionesLecturaComponent } from '../../../componentes/notificaciones-lectura/notificaciones-lectura';
import { NotificacionesBandejaComponent } from '../../../componentes/notificaciones-bandeja/notificaciones-bandeja';

@Component({
  selector: 'fin-notificaciones-tableta',
  imports: [
    CdkTrapFocus,
    NotificacionesBandejaComponent,
    NotificacionesCategoriasComponent,
    NotificacionesLecturaComponent,
  ],
  template: `
    <div
      class="grid min-h-0 min-w-0 flex-1 grid-rows-[minmax(0,1fr)] items-stretch gap-4"
      [class]="
        f.horizontal()
          ? 'grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] min-[1180px]:grid-cols-[12rem_minmax(0,1.15fr)_minmax(0,1fr)]'
          : 'grid-cols-[minmax(0,1fr)]'
      "
      [attr.data-orientacion]="f.orientacion()"
    >
      @if (f.horizontal()) {
        <aside
          class="hidden max-h-full min-h-0 min-w-0 self-start overflow-y-auto rounded-card border border-border bg-card p-3 shadow-card min-[1180px]:block"
          data-slot="categorias-laterales"
          [attr.aria-label]="i18n.t('notifications.filter.label')"
        >
          <app-notificaciones-categorias />
        </aside>
        <fin-notificaciones-bandeja [conBarra]="true" class="min-[1180px]:[&_[data-slot=barra-de-avisos]]:hidden">
          <header
            encabezado-bandeja
            class="flex min-h-11 shrink-0 items-center justify-between gap-3 border-b border-border px-4"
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
          <h2 class="flex min-h-11 shrink-0 items-center border-b border-border px-4 text-sm font-semibold">
            {{ i18n.t('notifications.tablet.reading') }}
          </h2>
          <app-notificaciones-lectura class="min-h-0 flex-1 overflow-y-auto p-4" [conRelacionados]="true" />
        </section>
      } @else {
        <fin-notificaciones-bandeja [conBarra]="true" />
      }
    </div>
    @if (!f.horizontal() && f.panelAbierto() && f.seleccionada()) {
      <div
        class="fixed inset-0 z-40 bg-foreground/30"
        data-slot="velo-del-panel"
        aria-hidden="true"
        (click)="f.cerrarPanel()"
      ></div>
      <section
        role="dialog"
        aria-modal="true"
        cdkTrapFocus
        [cdkTrapFocusAutoCapture]="true"
        class="fixed inset-y-0 end-0 z-50 w-[min(34rem,100vw)] overflow-y-auto bg-card p-6 shadow-card"
        data-slot="panel-lateral"
        [attr.aria-label]="i18n.t('notifications.tablet.reading')"
        (keydown.escape)="f.cerrarPanel()"
      >
        <app-notificaciones-lectura [conCierre]="true" [conRelacionados]="true" (cerrar)="f.cerrarPanel()" />
      </section>
    }
  `,
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col', 'data-slot': 'notificaciones-tableta' },
})
export class NotificacionesTabletaComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly f = inject(NotificationsFachada);
}
