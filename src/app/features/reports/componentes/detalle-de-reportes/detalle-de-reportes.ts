import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { ReportsFachada } from '../../reports.fachada';

@Component({
  selector: 'fin-detalle-de-reportes',
  template: `
    <h2 class="mb-3 text-base font-semibold">{{ i18n.t('reports.detail.title') }}</h2>
    <div class="grid grid-cols-1 gap-6 min-[1024px]:grid-cols-2">
      <table class="w-full text-sm tabular-nums">
        <caption class="sr-only">
          {{
            i18n.t('reports.incomeExpense.title')
          }}
        </caption>
        <thead>
          <tr class="text-left text-xs text-muted-foreground">
            <th scope="col" class="py-1">{{ i18n.t('reports.csv.month') }}</th>
            <th scope="col" class="py-1 text-right">{{ i18n.t('reports.csv.income') }}</th>
            <th scope="col" class="py-1 text-right">{{ i18n.t('reports.csv.expense') }}</th>
            <th scope="col" class="py-1 text-right">{{ i18n.t('reports.csv.net') }}</th>
          </tr>
        </thead>
        <tbody>
          @for (fila of f.reportSeries(); track fila.key) {
            <tr class="border-t border-border">
              <th scope="row" class="py-1.5 text-left font-medium">{{ fila.month }}</th>
              <td class="py-1.5 text-right">{{ f.compactMoney(fila.income) }}</td>
              <td class="py-1.5 text-right">{{ f.compactMoney(fila.expense) }}</td>
              <td class="py-1.5 text-right">{{ f.compactMoney(fila.net) }}</td>
            </tr>
          }
        </tbody>
      </table>
      <table class="w-full text-sm tabular-nums">
        <caption class="sr-only">
          {{
            i18n.t('reports.categories.title')
          }}
        </caption>
        <thead>
          <tr class="text-left text-xs text-muted-foreground">
            <th scope="col" class="py-1">{{ i18n.t('reports.csv.category') }}</th>
            <th scope="col" class="py-1 text-right">{{ i18n.t('reports.csv.expense') }}</th>
            <th scope="col" class="py-1 text-right">{{ i18n.t('reports.csv.percentage') }}</th>
          </tr>
        </thead>
        <tbody>
          @for (fila of f.reportCategories(); track fila.name) {
            <tr class="border-t border-border">
              <th scope="row" class="py-1.5 text-left font-medium">{{ fila.name }}</th>
              <td class="py-1.5 text-right">{{ f.compactMoney(fila.value) }}</td>
              <td class="py-1.5 text-right">{{ fila.percent }} %</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  host: { class: 'block min-w-0 rounded-2xl border border-border bg-card p-4', 'data-slot': 'detalle' },
})
export class DetalleDeReportesComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
}
