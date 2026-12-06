import { Component, inject } from '@angular/core';
import { ChartCardComponent } from '@ui/chart';
import { PortfolioFachada } from '../portfolio-fachada';

@Component({
  selector: 'fin-cartera-distribucion',
  imports: [ChartCardComponent],
  host: { class: 'grid min-w-0 gap-2', 'data-slot': 'distribucion' },
  template: `
    <fin-chart-card
      [title]="fachada.i18n.t('portfolio.chart.distribution')"
      [option]="fachada.distributionOption()"
      [hasData]="fachada.hasInvestments()"
      [empty]="fachada.i18n.t('portfolio.chart.empty')"
    />
    @if (fachada.distribucionPorTipo().length) {
      <ul
        data-slot="porcentajes"
        class="grid gap-1 text-sm"
        [attr.aria-label]="fachada.i18n.t('portfolio.chart.distribution')"
      >
        @for (parte of fachada.distribucionPorTipo(); track parte.tipo) {
          <li class="flex items-center justify-between gap-3">
            <span class="truncate">{{ parte.tipo }}</span>
            <strong class="tabular-nums">{{ fachada.porcentaje(parte.porcentaje) }}</strong>
          </li>
        }
      </ul>
    }
  `,
})
export class CarteraDistribucionComponent {
  protected readonly fachada = inject(PortfolioFachada);
}
