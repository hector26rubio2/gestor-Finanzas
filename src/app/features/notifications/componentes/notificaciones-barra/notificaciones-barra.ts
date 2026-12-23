import { Component, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SegmentedComponent } from '@ui/segmented';
import { UiSelectComponent } from '@ui/select';
import { NotificationsFachada } from '../../notifications.fachada';

@Component({
  selector: 'fin-notificaciones-barra',
  imports: [FormsModule, SegmentedComponent, UiSelectComponent],
  host: {
    '[class]': "movil() ? 'grid min-w-0 gap-3' : 'flex min-w-0 flex-wrap items-center gap-3'",
    'data-slot': 'barra-de-avisos',
  },
  template: `
    <fin-segmented
      estilo="acento"
      [anchoCompleto]="movil()"
      data-tour="notificaciones-filtro"
      [ariaLabel]="f.i18n.t('notifications.filter.label')"
      [value]="f.filtro()"
      [options]="f.opcionesSegmentadas()"
      (valueChange)="f.cambiarFiltro($event)"
    />
    <div
      [class]="
        movil()
          ? 'grid min-w-0 grid-cols-1 items-center gap-2 min-[400px]:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]'
          : 'contents'
      "
      [attr.data-slot]="movil() ? 'filtro-categoria-movil' : null"
    >
      @if (movil()) {
        <span class="text-sm font-medium">{{ f.i18n.t('notifications.tablet.categories') }}</span>
      }
      <fin-select
        [class]="movil() ? 'min-w-0 [&_[data-slot=select-trigger]]:min-h-11' : 'w-56'"
        [ngModel]="f.categoria()"
        (ngModelChange)="f.elegirCategoria($event)"
        [options]="f.opcionesDeCategoria()"
        [ariaLabel]="f.i18n.t('notifications.tablet.categories')"
      />
    </div>
  `,
})
export class NotificacionesBarraComponent {
  protected readonly f = inject(NotificationsFachada);
  readonly movil = input(false);
}
