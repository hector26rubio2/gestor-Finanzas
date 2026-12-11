import { Component, inject } from '@angular/core';
import { ChartComponent } from '@ui/chart';
import { EmptyStateComponent } from '@ui/empty-state';
import { PortfolioFachada } from '../portfolio-fachada';

@Component({
  selector: 'fin-cartera-distribucion-movil',
  imports: [ChartComponent, EmptyStateComponent],
  host: { class: 'block min-w-0', 'data-slot': 'distribucion' },
  template: `
    <section class="grid min-w-0 gap-2 rounded-card bg-card p-4 shadow-card">
      <h2 class="text-base font-bold">{{ fachada.i18n.t('portfolio.chart.distribution') }}</h2>
      @if (fachada.hasInvestments()) {
        <div class="grid min-w-0 items-center gap-3 [grid-template-columns:minmax(0,1fr)_minmax(0,1.1fr)]">
          <fin-chart
            [option]="fachada.distributionCardOption()"
            [height]="170"
            [ariaLabel]="fachada.i18n.t('portfolio.chart.distribution')"
          />
          <ul data-slot="porcentajes" class="grid min-w-0 gap-2.5 text-sm">
            @for (parte of fachada.leyendaDelAnillo(); track parte.tipo) {
              <li class="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2">
                <span class="size-2.5 rounded-full" [style.background]="parte.color" aria-hidden="true"></span>
                <span class="truncate text-xs text-muted-foreground">{{ parte.tipo }}</span>
                <strong class="text-xs tabular-nums">{{ fachada.porcentaje(parte.porcentaje) }}</strong>
                <span></span>
                <span class="col-span-2 truncate text-xs font-semibold tabular-nums">{{
                  fachada.store.money(parte.valor)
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
export class CarteraDistribucionMovilComponent {
  protected readonly fachada = inject(PortfolioFachada);
}
