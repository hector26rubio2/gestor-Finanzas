import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented/segmented';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { DashboardFachada } from '../../dashboard.fachada';
import { InicioFiltrosComponent } from '../inicio-filtros/inicio-filtros';

@Component({
  selector: 'fin-inicio-barra',
  imports: [
    HlmButton,
    HlmPopoverImports,
    HlmTooltip,
    IconComponent,
    InicioFiltrosComponent,
    SegmentedComponent,
    SelectorPeriodoComponent,
  ],
  host: { class: 'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2', 'data-slot': 'barra-herramientas' },
  template: `
    <fin-segmented
      class="w-[26rem] max-w-full min-w-0 max-[1000px]:w-[20rem] max-[1000px]:[&_button]:px-2!"
      data-tour="dashboard-vista"
      [anchoCompleto]="true"
      [value]="f.pestana()"
      [options]="f.opcionesDePestana()"
      [ariaLabel]="f.i18n.t('dashboard.view.ariaLabel')"
      (valueChange)="f.elegirPestana($event)"
    />
    <div class="ms-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2">
      <fin-selector-periodo
        class="max-w-full min-w-0"
        data-tour="dashboard-periodo"
        [conFlechas]="true"
        [detalleCompleto]="true"
        [etiquetasCompletas]="true"
        [seleccion]="f.seleccionDePeriodo()"
        (seleccionChange)="f.cambiarSeleccionDePeriodo($event)"
      />
      <hlm-popover align="end">
        <button
          hlmPopoverTrigger
          hlmBtn
          variant="secondary"
          type="button"
          class="h-11 shrink-0 rounded-xl px-4"
          data-slot="abrir-filtros"
          data-tour="dashboard-filtros"
          aria-haspopup="dialog"
          [hlmTooltip]="f.i18n.t('dashboard.filters.open')"
        >
          <fin-icon name="filter" /><span>{{ f.i18n.t('dashboard.filters.open') }}</span>
          @if (f.filtrosActivos()) {
            <span class="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{{
              f.filtrosActivos()
            }}</span>
          }
        </button>
        <div
          *hlmPopoverPortal="let ctx"
          hlmPopoverContent
          class="w-[min(22rem,calc(100vw-1.5rem))] max-h-[min(36rem,calc(100dvh-8rem))] overflow-y-auto p-4"
          data-slot="popover-de-filtros"
          [attr.aria-label]="f.i18n.t('dashboard.filters.open')"
        >
          <fin-inicio-filtros class="grid gap-3" [conEtiquetas]="true" />
        </div>
      </hlm-popover>
    </div>
    <p class="sr-only" role="status" aria-live="polite">
      {{
        f.i18n.t('dashboard.filters.summary', {
          period: f.periodo.periodLabel(),
          count: f.numero(f.movements().length),
        })
      }}
    </p>
  `,
})
export class InicioBarraComponent {
  protected readonly f = inject(DashboardFachada);
}
