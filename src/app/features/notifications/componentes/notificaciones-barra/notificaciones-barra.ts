import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SegmentedComponent } from '@ui/segmented';
import { UiSelectComponent } from '@ui/select';
import { NotificationsFachada } from '../../notifications.fachada';

@Component({
  selector: 'fin-notificaciones-barra',
  imports: [FormsModule, SegmentedComponent, UiSelectComponent],
  host: { class: 'flex flex-wrap items-center gap-3', 'data-slot': 'barra-de-avisos' },
  template: `
    <fin-segmented
      estilo="acento"
      data-tour="notificaciones-filtro"
      [ariaLabel]="f.i18n.t('notifications.filter.label')"
      [value]="f.filtro()"
      [options]="f.opcionesSegmentadas()"
      (valueChange)="f.cambiarFiltro($event)"
    />
    <fin-select
      class="w-56"
      [ngModel]="f.categoria()"
      (ngModelChange)="f.elegirCategoria($event)"
      [options]="f.opcionesDeCategoria()"
      [ariaLabel]="f.i18n.t('notifications.tablet.categories')"
    />
  `,
})
export class NotificacionesBarraComponent {
  protected readonly f = inject(NotificationsFachada);
}
