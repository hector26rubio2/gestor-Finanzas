import { Component, computed, inject, input } from '@angular/core';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { I18nService } from '@core/i18n';
import { KpiComponent } from '@ui/kpi';
import { ReportsFachada } from '../../reports.fachada';

@Component({
  selector: 'fin-indicadores-de-reportes',
  imports: [HlmTooltip, KpiComponent],
  template: `
    @if (compacto()) {
      <dl
        class="grid min-w-0 overflow-hidden rounded-xl border border-border"
        [class]="sinTruncar() ? 'gap-px bg-border' : 'divide-x divide-border bg-card'"
        [style.grid-template-columns]="plantillaDeColumnas()"
        data-tour="reportes-kpis"
        data-slot="reportes-kpis-compactos"
      >
        @for (dato of indicadoresCompactos(); track dato.clave) {
          <div
            class="flex min-h-12 min-w-0 items-center justify-between gap-2 px-3 py-2"
            [class]="sinTruncar() ? 'flex-wrap bg-card gap-x-2 gap-y-0.5' : ''"
            [hlmTooltip]="dato.ayuda ? dato.valor + ' · ' + dato.ayuda : dato.valor"
            tabindex="0"
          >
            <dt
              class="min-w-0 text-xs font-medium text-muted-foreground"
              [class]="sinTruncar() ? 'wrap-anywhere' : 'truncate'"
            >
              {{ dato.etiqueta }}
            </dt>
            <dd
              class="m-0 min-w-0 text-end text-sm font-semibold tabular-nums"
              [class]="sinTruncar() ? 'ms-auto wrap-anywhere' : 'truncate'"
            >
              {{ dato.valor }}
            </dd>
          </div>
        }
      </dl>
    } @else {
      <div class="grid gap-2.5" data-tour="reportes-kpis" [style.grid-template-columns]="plantillaDeColumnas()">
        @if (!sinFlujoNeto()) {
          <fin-kpi
            [compact]="compacto()"
            [row]="!compacto()"
            [label]="i18n.t('reports.kpi.net.label')"
            icon="trendUp"
            [value]="f.dinero(f.reportNet())"
            [hint]="i18n.t('reports.kpi.net.hint')"
          />
        }
        <fin-kpi
          [compact]="compacto()"
          [row]="!compacto()"
          [label]="i18n.t('reports.kpi.savingsRate.label')"
          icon="percent"
          [value]="f.reportSavingsRate()"
          [hint]="i18n.t('reports.kpi.savingsRate.hint')"
        />
        <fin-kpi
          [compact]="compacto()"
          [row]="!compacto()"
          [label]="i18n.t('reports.kpi.averageExpense.label')"
          icon="trendDown"
          tone="danger"
          [value]="f.gastoPromedioVisible()"
          [hint]="i18n.t('reports.kpi.averageExpense.hint')"
        />
        <fin-kpi
          [compact]="compacto()"
          [row]="!compacto()"
          [label]="i18n.t('reports.kpi.topCategory.label')"
          icon="tag"
          [value]="f.topCategory().name"
          [hint]="f.dinero(f.topCategory().value)"
        />
      </div>
    }
  `,
  host: { class: 'block min-w-0', 'data-slot': 'indicadores' },
})
export class IndicadoresDeReportesComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
  readonly columnas = input(2);
  readonly compacto = input(false);
  readonly sinTruncar = input(false);
  readonly sinFlujoNeto = input(false);
  protected readonly indicadoresCompactos = computed(() => [
    ...(this.sinFlujoNeto()
      ? []
      : [
          {
            clave: 'neto',
            etiqueta: this.i18n.t('reports.kpi.net.label'),
            valor: this.f.dinero(this.f.reportNet()),
            ayuda: this.i18n.t('reports.kpi.net.hint'),
          },
        ]),
    {
      clave: 'ahorro',
      etiqueta: this.i18n.t('reports.kpi.savingsRate.label'),
      valor: this.f.reportSavingsRate(),
      ayuda: this.i18n.t('reports.kpi.savingsRate.hint'),
    },
    {
      clave: 'promedio',
      etiqueta: this.i18n.t('reports.kpi.averageExpense.label'),
      valor: this.f.gastoPromedioVisible(),
      ayuda: this.i18n.t('reports.kpi.averageExpense.hint'),
    },
    {
      clave: 'categoria',
      etiqueta: this.i18n.t('reports.kpi.topCategory.label'),
      valor: this.f.topCategory().name,
      ayuda: this.f.dinero(this.f.topCategory().value),
    },
  ]);
  protected readonly plantillaDeColumnas = computed(() => `repeat(${this.columnas()}, minmax(0, 1fr))`);
}
