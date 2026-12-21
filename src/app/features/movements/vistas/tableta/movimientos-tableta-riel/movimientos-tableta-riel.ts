import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, computed, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { IconComponent, IconName } from '@ui/icon';
import { MovementsFachada } from '../../../movements.fachada';
import { MovimientosFiltrosComponent } from '../../../componentes/movimientos-filtros/movimientos-filtros';
import { SeccionDeFiltros } from '../../../dominio/seleccion-de-lista';

interface BotonDeRiel {
  readonly seccion: Exclude<SeccionDeFiltros, 'todas'>;
  readonly icono: IconName;
  readonly etiqueta: string;
  readonly activo: boolean;
}

@Component({
  selector: 'app-movimientos-tableta-riel',
  imports: [HlmTooltip, HlmButton, HlmPopoverImports, IconComponent, MovimientosFiltrosComponent],
  host: { class: 'flex flex-col items-center gap-2', 'data-slot': 'tableta-filtros-riel' },
  template: `
    @for (boton of botones(); track boton.seccion) {
      <hlm-popover align="start">
        <button
          hlmPopoverTrigger
          hlmBtn
          variant="ghost"
          type="button"
          class="relative size-11 rounded-xl p-0"
          data-slot="riel-filtro"
          aria-haspopup="dialog"
          [attr.data-seccion]="boton.seccion"
          [attr.aria-label]="boton.etiqueta"
          [hlmTooltip]="boton.etiqueta"
          [class.bg-accent]="boton.activo"
          [class.text-primary]="boton.activo"
        >
          <fin-icon [name]="boton.icono" />
          @if (boton.activo) {
            <span class="absolute end-2 top-2 size-2 rounded-full bg-primary" aria-hidden="true"></span>
          }
        </button>
        <div
          *hlmPopoverPortal="let ctx"
          hlmPopoverContent
          class="max-h-[min(30rem,calc(100dvh-8rem))] w-[min(18rem,calc(100vw-1.5rem))] overflow-y-auto p-3"
          [attr.aria-label]="boton.etiqueta"
        >
          <app-movimientos-filtros [seccion]="boton.seccion" />
        </div>
      </hlm-popover>
    }
    @if (f.filtrosActivos()) {
      <button
        hlmBtn
        variant="ghost"
        type="button"
        class="size-11 rounded-xl p-0"
        data-slot="riel-limpiar"
        [attr.aria-label]="f.i18n.t('movements.filters.clear')"
        [hlmTooltip]="f.i18n.t('movements.filters.clear')"
        (click)="f.limpiarFiltros()"
      >
        <fin-icon name="close" />
      </button>
    }
  `,
})
export class MovimientosTabletaRielComponent {
  protected readonly f = inject(MovementsFachada);

  protected readonly botones = computed<BotonDeRiel[]>(() => [
    {
      seccion: 'periodo',
      icono: 'calendar',
      etiqueta: this.f.i18n.t('movements.chips.periodLabel'),
      activo: false,
    },
    {
      seccion: 'tipo',
      icono: 'repeat',
      etiqueta: this.f.i18n.t('movements.filters.type'),
      activo: this.f.tipoElegido() !== 'todos',
    },
    {
      seccion: 'cuenta',
      icono: 'accounts',
      etiqueta: this.f.i18n.t('movements.filters.account'),
      activo: this.f.cuentaFiltrada() !== 'all',
    },
    {
      seccion: 'categoria',
      icono: 'tag',
      etiqueta: this.f.i18n.t('movements.filters.category'),
      activo: (this.f.categoriaElegida() ?? 'all') !== 'all',
    },
  ]);
}
