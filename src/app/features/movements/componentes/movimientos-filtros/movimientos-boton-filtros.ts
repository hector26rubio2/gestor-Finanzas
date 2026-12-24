import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon/icon';
import { MovementsFachada } from '../../movements.fachada';
import { MovimientosHojaFiltrosComponent } from '../movimientos-hoja-filtros/movimientos-hoja-filtros';

@Component({
  selector: 'app-movimientos-boton-filtros',
  imports: [HlmButton, IconComponent, MovimientosHojaFiltrosComponent],
  host: { class: 'shrink-0' },
  template: `
    <button
      hlmBtn
      variant="secondary"
      type="button"
      data-slot="abrir-filtros"
      data-tour="tabla-filtros"
      class="h-11 gap-2 rounded-xl px-4"
      aria-haspopup="dialog"
      [attr.aria-expanded]="f.filtrosAbiertos()"
      (click)="f.filtrosAbiertos.set(true)"
    >
      <fin-icon name="filter" /><span>{{ f.i18n.t('movements.filters.title') }}</span>
      @if (f.filtrosActivos()) {
        <span class="rounded-full bg-primary px-2 text-xs leading-5 text-primary-foreground">{{
          f.filtrosActivos()
        }}</span>
      }
    </button>
    <app-movimientos-hoja-filtros [conPeriodo]="conPeriodo()" />
  `,
})
export class MovimientosBotonFiltrosComponent {
  readonly conPeriodo = input(true);
  protected readonly f = inject(MovementsFachada);
}
