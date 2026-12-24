import { Component, inject, input } from '@angular/core';
import { ChartComponent } from '@ui/chart';
import { EmptyStateComponent } from '@ui/empty-state';
import { PortfolioFachada } from '../../portfolio.fachada';

@Component({
  selector: 'fin-cartera-distribucion',
  imports: [ChartComponent, EmptyStateComponent],
  host: { class: 'block min-w-0', 'data-slot': 'distribucion' },
  template: `
    <section class="@container grid h-full min-w-0 content-start gap-3 rounded-card bg-card p-4 shadow-card">
      <h2 class="text-base font-bold">{{ fachada.i18n.t('portfolio.chart.distribution') }}</h2>
      @if (fachada.hasInvestments()) {
        <div class="grid min-w-0 items-center gap-3 @min-[24rem]:grid-cols-2">
          <fin-chart
            [option]="fachada.distributionOption()"
            [height]="alto()"
            [ariaLabel]="fachada.i18n.t('portfolio.chart.distribution')"
          />
          <ul data-slot="porcentajes" class="m-0 grid min-w-0 list-none p-0">
            @for (parte of fachada.leyendaDelAnillo(); track parte.tipo) {
              <li class="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-x-2 py-1.5 text-sm">
                <span class="size-2.5 rounded-full" [style.background]="parte.color" aria-hidden="true"></span>
                <span class="wrap-anywhere">{{ parte.tipo }}</span>
                <strong class="tabular-nums">{{ fachada.porcentaje(parte.porcentaje) }}</strong>
                <span class="col-start-2 text-xs text-muted-foreground tabular-nums wrap-anywhere">{{
                  fachada.dinero(parte.valor)
                }}</span>
              </li>
            }
          </ul>
        </div>
      } @else {
        <fin-empty icon="portfolio" [title]="fachada.i18n.t('portfolio.chart.empty')" [detail]="''" />
      }
    </section>
  `,
})
export class CarteraDistribucionComponent {
  protected readonly fachada = inject(PortfolioFachada);
  readonly alto = input(180);
}
