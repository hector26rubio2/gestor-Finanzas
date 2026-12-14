import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { I18nService } from '@core/i18n';
import { FormsModule } from '@angular/forms';
import { SegmentedComponent } from '@ui/segmented';
import { UiSelectComponent } from '@ui/select';
import { NotificationsFachada } from '../../../notifications.fachada';
import { NotificacionesTabletaCategoriasComponent } from '../notificaciones-tableta-categorias/notificaciones-tableta-categorias';
import { NotificacionesTabletaLecturaComponent } from '../notificaciones-tableta-lectura/notificaciones-tableta-lectura';
import { NotificacionesTabletaListaComponent } from '../notificaciones-tableta-lista/notificaciones-tableta-lista';

@Component({
  selector: 'fin-notificaciones-tableta',
  imports: [
    FormsModule,
    UiSelectComponent,
    NotificacionesTabletaCategoriasComponent,
    NotificacionesTabletaLecturaComponent,
    NotificacionesTabletaListaComponent,
    SegmentedComponent,
  ],
  template: `
    <div
      class="grid min-w-0 items-start gap-5"
      [class]="
        f.horizontal()
          ? 'min-h-0 flex-1 grid-cols-[15rem_minmax(0,1fr)_18rem] grid-rows-[minmax(0,1fr)] min-[1180px]:grid-cols-[15rem_minmax(0,1fr)_24rem]'
          : 'grid-cols-[minmax(0,1fr)] pb-4'
      "
      [attr.data-orientacion]="f.orientacion()"
    >
      @if (f.horizontal()) {
        <aside
          class="relative max-h-full self-start overflow-y-auto rounded-card bg-card p-3 shadow-card"
          data-slot="categorias-laterales"
          [attr.aria-label]="i18n.t('notifications.filter.label')"
        >
          <app-notificaciones-tableta-categorias />
        </aside>
      } @else {
        <div class="flex flex-wrap items-center gap-3" data-slot="barra-de-avisos">
          <fin-segmented
            estilo="acento"
            data-tour="notificaciones-filtro"
            [ariaLabel]="i18n.t('notifications.filter.label')"
            [value]="f.filtro()"
            [options]="f.opcionesSegmentadas()"
            (valueChange)="f.cambiarFiltro($event)"
          />
          <fin-select
            class="w-56"
            [ngModel]="f.categoria()"
            (ngModelChange)="f.elegirCategoria($event)"
            [options]="f.opcionesDeCategoria()"
            [ariaLabel]="i18n.t('notifications.tablet.categories')"
          />
        </div>
      }
      <app-notificaciones-tableta-lista
        [class]="f.horizontal() ? 'relative -m-1 h-full min-h-0 overflow-y-auto p-1' : ''"
      />
      @if (f.horizontal()) {
        <section
          role="region"
          class="relative max-h-full min-w-0 self-start overflow-y-auto rounded-card bg-card p-5 shadow-card"
          data-slot="lectura-persistente"
          [attr.aria-label]="i18n.t('notifications.tablet.reading')"
        >
          <app-notificaciones-tableta-lectura />
        </section>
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
        <app-notificaciones-tableta-lectura [conCierre]="true" (cerrar)="f.cerrarPanel()" />
      </section>
    }
  `,
  host: {
    class: 'min-w-0',
    '[class]': "f.horizontal() ? 'flex min-h-0 flex-1 flex-col' : 'block'",
    'data-slot': 'notificaciones-tableta',
  },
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
