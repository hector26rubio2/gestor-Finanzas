import { Component, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { ChartCardComponent } from '@ui/chart';
import { SegmentedComponent } from '@ui/segmented';
import { AccountsFachada } from '../../accounts.fachada';

@Component({
  selector: 'fin-cuentas-grafica-flujo',
  imports: [ChartCardComponent, SegmentedComponent],
  host: { 'data-slot': 'grafica-de-flujo', class: 'block min-w-0', '[class.h-full]': "alto() === 'fill'" },
  template: `
    <fin-chart-card
      [title]="fachada.flujoTitulo()"
      [option]="fachada.flujoOption()"
      [hasData]="fachada.flujoConDatos()"
      [empty]="fachada.flujoVacio()"
      [height]="alto()"
    >
      <fin-segmented
        finChartAcciones
        [value]="fachada.vistaDeFlujo()"
        [options]="fachada.opcionesDeFlujo()"
        [ariaLabel]="i18n.t('accounts.chart.flow.label')"
        (valueChange)="fachada.elegirVistaDeFlujo($event)"
      />
    </fin-chart-card>
  `,
})
export class GraficaDeFlujoComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);
  readonly alto = input<number | 'fill'>(280);
}
