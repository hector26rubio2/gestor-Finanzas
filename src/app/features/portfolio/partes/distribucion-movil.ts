import { Component, inject } from '@angular/core';
import { ChartComponent } from '@ui/chart';
import { EmptyStateComponent } from '@ui/empty-state';
import { PortfolioFachada } from '../portfolio-fachada';

@Component({
  selector: 'fin-cartera-distribucion-movil',
  imports: [ChartComponent, EmptyStateComponent],
  host: { class: 'block min-w-0', 'data-slot': 'distribucion' },
  template: `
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
              class="grid min-h-11 min-w-0 grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-3 py-2 text-sm"
            >
              <span class="size-2.5 rounded-full" [style.background]="parte.color" aria-hidden="true"></span>
              <span class="truncate" [attr.title]="parte.tipo">{{ parte.tipo }}</span>
              <span class="text-xs text-muted-foreground tabular-nums">{{ fachada.porcentaje(parte.porcentaje) }}</span>
              <strong class="min-w-[6.5rem] text-end text-sm tabular-nums">{{
                fachada.store.money(parte.valor)
              }}</strong>
            </li>
          }
        </ul>
      } @else {
        <fin-empty icon="portfolio" [title]="fachada.i18n.t('portfolio.chart.empty')" [detail]="''" />
      }
    </section>
  `,
})
export class CarteraDistribucionMovilComponent {
  protected readonly fachada = inject(PortfolioFachada);
}
