import { Component, inject, input, output } from '@angular/core';
import type { Investment } from '@core/state';
import { presentacionDeInstrumento, variacionDeInversion } from '@shared/utils';
import { EmptyStateComponent } from '@ui/empty-state';
import { IconComponent } from '@ui/icon';
import { PortfolioFachada } from '../../../portfolio.fachada';

@Component({
  selector: 'app-patrimonio-tableta-tabla',
  imports: [EmptyStateComponent, IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'lista-de-inversiones' },
  template: `
    <section
      class="grid min-w-0 gap-2 rounded-card bg-card p-4 shadow-card"
      [attr.aria-label]="fachada.i18n.t('portfolio.section.investments')"
    >
      <h2 class="px-1 text-base font-bold">{{ fachada.i18n.t('portfolio.section.investments') }}</h2>
      @if (fachada.inversiones().length) {
        <div
          role="table"
          [attr.aria-label]="fachada.i18n.t('portfolio.section.investments')"
          data-slot="tabla-de-activos"
        >
          <div role="rowgroup">
            <div
              role="row"
              class="grid items-center gap-x-3 px-2 pb-1 text-xs font-semibold text-muted-foreground"
              [class]="columnas()"
            >
              <span role="columnheader">{{ fachada.i18n.t('portfolio.column.name') }}</span>
              <span role="columnheader" class="text-end" [class]="claseDeCosto()">{{
                fachada.i18n.t('portfolio.column.cost')
              }}</span>
              <span role="columnheader" class="text-end">{{ fachada.i18n.t('portfolio.column.value') }}</span>
              <span role="columnheader" class="text-end">{{ fachada.i18n.t('portfolio.column.return') }}</span>
            </div>
          </div>
          <div role="rowgroup" class="divide-y divide-border">
            @for (inversion of fachada.inversiones(); track inversion.id) {
              <button
                type="button"
                role="row"
                data-slot="fila-de-inversion"
                class="grid min-h-14 [overflow-wrap:anywhere] w-full items-center gap-x-3 rounded-lg px-2 py-1.5 text-start transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                [class]="columnas()"
                [class.bg-accent]="inversion.id === seleccionadaId()"
                [attr.aria-selected]="inversion.id === seleccionadaId()"
                (click)="elegir.emit(inversion)"
              >
                <span role="cell" class="flex min-w-0 items-center gap-3">
                  <span
                    class="grid size-10 shrink-0 place-items-center rounded-xl"
                    [class]="instrumento(inversion).tinte"
                    data-slot="icono-de-instrumento"
                  >
                    <fin-icon [name]="instrumento(inversion).icono" class="[--icon-size:20px]" />
                  </span>
                  <span class="grid min-w-0">
                    <strong
                      class="whitespace-normal [overflow-wrap:anywhere] text-base"
                      [attr.title]="inversion.name"
                      >{{ inversion.name }}</strong
                    >
                    <small class="whitespace-normal [overflow-wrap:anywhere] text-sm text-muted-foreground">{{
                      inversion.type
                    }}</small>
                  </span>
                </span>
                <span
                  role="cell"
                  class="text-end text-base text-muted-foreground tabular-nums"
                  [class]="claseDeCosto()"
                  >{{ fachada.dinero(inversion.cost, inversion.currency) }}</span
                >
                <span role="cell" class="text-end text-base font-bold [overflow-wrap:anywhere] tabular-nums">{{
                  fachada.dinero(inversion.value, inversion.currency)
                }}</span>
                <span
                  role="cell"
                  class="inline-flex items-center justify-end gap-0.5 text-sm font-semibold tabular-nums"
                  [class]="variacion(inversion).clase"
                >
                  @if (variacion(inversion).icono; as icono) {
                    <fin-icon [name]="icono" class="[--icon-size:14px]" />
                  }
                  {{ fachada.rendimientoDe(inversion.value, inversion.cost) }}
                </span>
              </button>
            }
          </div>
        </div>
      } @else {
        <fin-empty icon="portfolio" [title]="fachada.i18n.t('portfolio.chart.empty')" [detail]="''" />
      }
    </section>
  `,
})
export class PatrimonioTabletaTablaComponent {
  protected readonly fachada = inject(PortfolioFachada);
  readonly seleccionadaId = input<string | null>(null);
  readonly costoSoloAncho = input(false);
  readonly elegir = output<Investment>();

  protected columnas(): string {
    return this.costoSoloAncho()
      ? 'grid-cols-[minmax(0,1fr)_8rem_5.5rem] min-[1180px]:grid-cols-[minmax(0,1fr)_7.5rem_8rem_5.5rem]'
      : 'grid-cols-[minmax(0,1fr)_7.5rem_8rem_5.5rem]';
  }

  protected claseDeCosto(): string {
    return this.costoSoloAncho() ? 'max-[1179.98px]:hidden' : '';
  }

  protected instrumento(inversion: Investment) {
    return presentacionDeInstrumento(inversion.type);
  }

  protected variacion(inversion: Investment) {
    return variacionDeInversion(inversion.value, inversion.cost, inversion.sinValoracion);
  }
}
