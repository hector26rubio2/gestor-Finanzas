import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { IconComponent } from '@ui/icon/icon';
import { MovementsFachada } from '../../movements.fachada';
import { MovimientosFiltrosComponent } from './movimientos-filtros';

@Component({
  selector: 'app-movimientos-boton-filtros',
  imports: [HlmButton, HlmPopoverImports, IconComponent, MovimientosFiltrosComponent],
  host: { class: 'shrink-0' },
  template: `
    <hlm-popover align="end">
      <button
        hlmPopoverTrigger
        hlmBtn
        variant="secondary"
        type="button"
        data-slot="abrir-filtros"
        data-tour="tabla-filtros"
        class="h-11 gap-2 rounded-xl px-4"
        aria-haspopup="dialog"
      >
        <fin-icon name="filter" /><span>{{ f.i18n.t('movements.filters.title') }}</span>
        @if (f.filtrosActivos()) {
          <span class="rounded-full bg-primary px-2 text-xs leading-5 text-primary-foreground">{{
            f.filtrosActivos()
          }}</span>
        }
      </button>
      <div
        *hlmPopoverPortal="let ctx"
        hlmPopoverContent
        class="max-h-[min(34rem,calc(100dvh-8rem))] w-[min(23rem,calc(100vw-1.5rem))] overflow-y-auto rounded-card p-3"
        [attr.aria-label]="f.i18n.t('movements.filters.title')"
      >
        <app-movimientos-filtros [conPeriodo]="conPeriodo()" />
      </div>
    </hlm-popover>
  `,
})
export class MovimientosBotonFiltrosComponent {
  readonly conPeriodo = input(true);
  protected readonly f = inject(MovementsFachada);
}
