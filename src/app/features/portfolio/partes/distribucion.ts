import { Component, inject } from '@angular/core';
import { ChartComponent } from '@ui/chart';
import { PortfolioFachada } from '../portfolio-fachada';

@Component({
  selector: 'fin-cartera-distribucion',
  imports: [ChartComponent],
  host: { class: 'block min-w-0', 'data-slot': 'distribucion' },
  template: `
    <section class="grid min-w-0 gap-2 rounded-card border border-border bg-card p-4 shadow-card">
      <h2 class="text-sm font-bold">{{ fachada.i18n.t('portfolio.chart.distribution') }}</h2>
      @if (fachada.hasInvestments()) {
        <div class="grid min-w-0 items-center gap-4 [grid-template-columns:minmax(0,1fr)_minmax(0,1fr)]">
          <fin-chart [option]="fachada.distributionCardOption()" [height]="190" />
          <ul data-slot="porcentajes" class="grid min-w-0 gap-2 text-sm">
            @for (parte of fachada.distribucionPorTipo(); track parte.tipo) {
              <li class="grid min-w-0 leading-tight">
                <span class="truncate text-xs text-muted-foreground">{{ parte.tipo }}</span>
                <strong class="truncate tabular-nums">{{ fachada.store.money(parte.valor) }}</strong>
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
  `,
})
export class CarteraDistribucionComponent {
  protected readonly fachada = inject(PortfolioFachada);
}
