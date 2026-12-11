import { Component, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { ChartCardComponent } from '@ui/chart';
import { AccountsFachada } from '../accounts-fachada';

@Component({
  selector: 'fin-cuentas-grafica-saldos',
  imports: [ChartCardComponent],
  host: { 'data-slot': 'grafica-de-saldos', class: 'block min-w-0' },
  template: `
    <fin-chart-card
      [title]="i18n.t('accounts.chart.balancesTitle')"
      [option]="fachada.balancesOption()"
      [hasData]="fachada.cuentasConDatos()"
      [empty]="i18n.t('accounts.chart.empty')"
      [height]="alto()"
    />
  `,
})
export class GraficaDeSaldosComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);
  readonly alto = input(280);
}
