import { Component, computed, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { KpiComponent } from '@ui/kpi';
import { ReportsFachada } from '../reports-fachada';

@Component({
  selector: 'fin-indicadores-de-reportes',
  imports: [KpiComponent],
  template: `
    <div class="grid gap-2.5" data-tour="reportes-kpis" [style.grid-template-columns]="plantillaDeColumnas()">
      @if (!sinFlujoNeto()) {
        <fin-kpi
          [label]="i18n.t('reports.kpi.net.label')"
          icon="trendUp"
          [value]="f.store.money(f.reportNet())"
          [hint]="i18n.t('reports.kpi.net.hint')"
        />
      }
      <fin-kpi
        [label]="i18n.t('reports.kpi.savingsRate.label')"
        icon="percent"
        [value]="f.reportSavingsRate()"
        [hint]="i18n.t('reports.kpi.savingsRate.hint')"
      />
      <fin-kpi
        [label]="i18n.t('reports.kpi.averageExpense.label')"
        icon="trendDown"
        tone="danger"
        [value]="f.store.money(f.reportAverageExpense())"
        [hint]="i18n.t('reports.kpi.averageExpense.hint')"
      />
      <fin-kpi
        [label]="i18n.t('reports.kpi.topCategory.label')"
        icon="tag"
        [value]="f.topCategory().name"
        [hint]="f.store.money(f.topCategory().value)"
      />
    </div>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'indicadores' },
})
export class IndicadoresDeReportesComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
  readonly columnas = input(2);
  readonly sinFlujoNeto = input(false);
  protected readonly plantillaDeColumnas = computed(() => `repeat(${this.columnas()}, minmax(0, 1fr))`);
}
