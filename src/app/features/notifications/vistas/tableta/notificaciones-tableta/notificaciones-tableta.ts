import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { I18nService } from '@core/i18n';
import { NotificationsFachada } from '../../../notifications.fachada';
import { NotificacionesCategoriasComponent } from '../../../componentes/notificaciones-categorias/notificaciones-categorias';
import { NotificacionesLecturaComponent } from '../../../componentes/notificaciones-lectura/notificaciones-lectura';
import { NotificacionesBandejaComponent } from '../../../componentes/notificaciones-bandeja/notificaciones-bandeja';

@Component({
  selector: 'fin-notificaciones-tableta',
  imports: [NotificacionesBandejaComponent, NotificacionesCategoriasComponent, NotificacionesLecturaComponent],
  template: `
    <div
      class="grid min-h-0 min-w-0 flex-1 grid-rows-[minmax(0,1fr)] items-stretch gap-4"
      [class]="
        f.horizontal()
          ? 'grid-cols-[15rem_minmax(0,1fr)_18rem] min-[1180px]:grid-cols-[15rem_minmax(0,1fr)_24rem]'
          : 'grid-cols-[minmax(0,1fr)]'
      "
      [attr.data-orientacion]="f.orientacion()"
    >
      @if (f.horizontal()) {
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
        #panelLateral
        role="region"
        tabindex="-1"
        class="fixed inset-y-0 end-0 z-50 w-[420px] max-w-full overflow-y-auto bg-card p-6 shadow-card outline-none"
        data-slot="panel-lateral"
        [attr.aria-label]="i18n.t('notifications.tablet.reading')"
        (keydown.escape)="f.cerrarPanel()"
      >
        <app-notificaciones-lectura [conCierre]="true" (cerrar)="f.cerrarPanel()" />
      </section>
    }
  `,
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col', 'data-slot': 'notificaciones-tableta' },
})
export class NotificacionesTabletaComponent {
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panelLateral');
  protected readonly i18n = inject(I18nService);
  protected readonly f = inject(NotificationsFachada);

  constructor() {
    effect(() => {
      if (this.f.panelAbierto()) queueMicrotask(() => this.panel()?.nativeElement.focus({ preventScroll: true }));
    });
  }
}
