import { Component, computed, inject, input } from '@angular/core';
import { ChartComponent } from '@ui/chart';
import { EmptyStateComponent } from '@ui/empty-state';
import { PortfolioFachada } from '../../portfolio.fachada';

@Component({
  selector: 'fin-cartera-distribucion',
  imports: [ChartComponent, EmptyStateComponent],
  host: { class: 'block min-w-0', 'data-slot': 'distribucion' },
  template: `
    @if (movil()) {
      <section class="grid min-w-0 gap-3 rounded-card bg-card p-4 shadow-card">
        <h2 class="text-base font-bold">{{ fachada.i18n.t('portfolio.chart.distribution') }}</h2>
        @if (fachada.hasInvestments()) {
          <fin-chart
            [option]="fachada.distributionMovilOption()"
            [height]="170"
            [ariaLabel]="fachada.i18n.t('portfolio.chart.distribution')"
          />
          <ul data-slot="porcentajes" class="grid min-w-0 divide-y divide-border">
            @for (parte of fachada.leyendaDelAnillo(); track parte.tipo) {
              <li
                class="grid min-h-11 min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 max-[360px]:grid-cols-[auto_minmax(0,1fr)_auto] py-2 text-sm"
              >
                <span class="size-2.5 rounded-full" [style.background]="parte.color" aria-hidden="true"></span>
                <span class="whitespace-normal [overflow-wrap:anywhere]">{{ parte.tipo }}</span>
                <span class="text-xs text-muted-foreground tabular-nums">{{
                  fachada.porcentaje(parte.porcentaje)
                }}</span>
                <strong class="col-start-2 col-span-2 min-w-0 text-end text-sm tabular-nums [overflow-wrap:anywhere]">{{
                  fachada.dinero(parte.valor)
                }}</strong>
              </li>
            }
          </ul>
        } @else {
          <fin-empty icon="portfolio" [title]="fachada.i18n.t('portfolio.chart.empty')" [detail]="''" />
        }
      </section>
    } @else {
      <section class="grid min-w-0 gap-2 rounded-card border border-border bg-card p-4 shadow-card">
        <h2 class="text-sm font-bold">{{ fachada.i18n.t('portfolio.chart.distribution') }}</h2>
        @if (fachada.hasInvestments()) {
          <div class="grid min-w-0 items-center gap-4 [grid-template-columns:minmax(0,1fr)_minmax(0,1fr)]">
            <fin-chart [option]="fachada.distributionCardOption()" [height]="altoAnillo()" />
            <ul data-slot="porcentajes" class="grid min-w-0 gap-2 text-sm">
              @for (parte of fachada.distribucionPorTipo(); track parte.tipo) {
                <li class="grid min-w-0 leading-tight">
                  <span class="whitespace-normal [overflow-wrap:anywhere] text-xs text-muted-foreground">{{
                    parte.tipo
                  }}</span>
                  <strong class="whitespace-normal [overflow-wrap:anywhere] tabular-nums">{{
                    fachada.dinero(parte.valor)
                  }}</strong>
                  <small class="text-xs text-muted-foreground tabular-nums">{{
                    fachada.porcentaje(parte.porcentaje)
                  }}</small>
                </li>
              }
            </ul>
          </div>
        } @else {
          <p class="text-sm text-muted-foreground">{{ fachada.i18n.t('portfolio.chart.empty') }}</p>
        }
      </section>
    }
  `,
})
export class CarteraDistribucionComponent {
  protected readonly fachada = inject(PortfolioFachada);
  readonly altoAnillo = input(190);
  readonly variante = input<'base' | 'movil'>('base');
  protected readonly movil = computed(() => this.variante() === 'movil');
}
