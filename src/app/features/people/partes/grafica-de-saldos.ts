import { Component, inject } from '@angular/core';
import { ChartCardComponent } from '@ui/chart';
import { PeopleFachada } from '../people-fachada';

@Component({
  selector: 'fin-personas-grafica',
  imports: [ChartCardComponent],
  host: { class: 'block min-w-0', 'data-slot': 'grafica-de-saldos' },
  template: `
    <fin-chart-card
      [title]="fachada.i18n.t('people.chart.balances')"
      [description]="fachada.i18n.t('people.chart.balancesHint')"
      [option]="fachada.balancesOption()"
      [hasData]="fachada.hasBalances()"
      [empty]="fachada.i18n.t('people.chart.empty')"
    />
  `,
})
export class PersonasGraficaComponent {
  protected readonly fachada = inject(PeopleFachada);
}
