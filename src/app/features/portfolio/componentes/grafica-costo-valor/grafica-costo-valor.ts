import { Component, inject, input } from '@angular/core';
import { ChartCardComponent } from '@ui/chart';
import { PortfolioFachada } from '../../portfolio.fachada';

@Component({
  selector: 'fin-cartera-costo-valor',
  imports: [ChartCardComponent],
  host: { class: 'block h-full min-w-0', 'data-slot': 'costo-valor' },
  template: `
    <fin-chart-card
      [title]="fachada.i18n.t('portfolio.chart.costValue')"
      [height]="alto()"
      [option]="fachada.costValueOption()"
      [hasData]="fachada.hasInvestments()"
      [empty]="fachada.i18n.t('portfolio.chart.empty')"
    />
  `,
})
export class CarteraCostoValorComponent {
  readonly alto = input<number | 'fill'>('fill');
  protected readonly fachada = inject(PortfolioFachada);
}
