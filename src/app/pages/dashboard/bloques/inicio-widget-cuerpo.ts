import { Component, inject, input } from '@angular/core';
import { ChartComponent, GraficaFantasmaComponent } from '@ui/chart';
import { DataTableComponent } from '@ui/data-table';
import { KpiComponent } from '@ui/kpi';
import { Widget } from '@shared/tablero/dashboard.model';
import { DashboardFachada } from '../dashboard-fachada';
import { AccountListComponent } from '../widgets/account-list/account-list';
import { CategoryListComponent } from '../widgets/category-list/category-list';
import { ColorScaleComponent } from '../widgets/color-scale/color-scale';
import { StatusBarsComponent } from '../widgets/status-bars/status-bars';

@Component({
  selector: 'fin-inicio-widget-cuerpo',
  imports: [
    AccountListComponent,
    CategoryListComponent,
    ChartComponent,
    ColorScaleComponent,
    DataTableComponent,
    GraficaFantasmaComponent,
    KpiComponent,
    StatusBarsComponent,
  ],
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col', 'data-slot': 'widget-cuerpo' },
  template: `
    @switch (widget().type) {
      @case ('flow') {
        @if (f.timeline().length) {
          <fin-chart
            [option]="f.flujoOption()"
            (pick)="f.alPulsarDimension('date', $event)"
            height="fill"
            [ariaLabel]="
              f.i18n.t('dashboard.widget.flow.ariaLabel', {
                income: f.store.money(f.income()),
                expense: f.store.money(f.expense()),
                count: f.timeline().length,
              })
            "
          />
        } @else {
          <fin-grafica-fantasma
            class="min-h-32 flex-1"
            tipo="barras"
            [mensaje]="f.i18n.t('dashboard.widget.empty.generic')"
            [alto]="120"
          />
        }
      }
      @case ('categories') {
        <fin-category-list
          [items]="f.categoryDistribution()"
          [selected]="f.globalCategory()"
          [emptyText]="f.i18n.t('dashboard.widget.categories.empty')"
          [ariaLabel]="f.i18n.t('dashboard.category.list.ariaLabel')"
          (pick)="f.datos.alternarCategoria($event)"
        />
      }
      @case ('accounts') {
        <fin-account-list
          [items]="f.accountDistribution()"
          [selected]="f.accountId()"
          [emptyText]="f.i18n.t('dashboard.widget.accounts.empty')"
          (pick)="f.datos.alternarCuenta($event)"
        />
      }
      @case ('trend') {
        @if (f.tendenciaConDatos()) {
          <fin-chart
            [option]="f.tendenciaOption()"
            (pick)="f.alPulsarDimension('date', $event)"
            height="fill"
            [ariaLabel]="f.i18n.t('dashboard.widget.trend.ariaLabel', { total: f.store.money(f.expense()) })"
          />
        } @else {
          <fin-grafica-fantasma
            class="min-h-32 flex-1"
            tipo="area"
            [mensaje]="f.i18n.t('dashboard.widget.trend.empty')"
            [alto]="120"
          />
        }
      }
      @case ('scatter') {
        @if (f.movements().length) {
          <fin-chart
            [option]="f.dispersionOption()"
            (pick)="f.alPulsarMovimiento($event)"
            height="fill"
            [ariaLabel]="f.i18n.t('dashboard.widget.scatter.ariaLabel')"
          />
        } @else {
          <fin-grafica-fantasma
            class="min-h-32 flex-1"
            tipo="linea"
            [mensaje]="f.i18n.t('dashboard.widget.scatter.empty')"
            [alto]="120"
          />
        }
      }
      @case ('donut') {
        @if (f.categoryDistribution().length) {
          <fin-chart
            [option]="f.anilloOption()"
            height="fill"
            (pick)="f.datos.alternarCategoria($event)"
            [ariaLabel]="f.i18n.t('dashboard.widget.donut.ariaLabel', { total: f.store.money(f.expense()) })"
          />
        } @else {
          <fin-grafica-fantasma
            class="min-h-32 flex-1"
            tipo="anillo"
            [mensaje]="f.i18n.t('dashboard.widget.donut.empty')"
            [alto]="120"
          />
        }
      }
      @case ('stacked') {
        @if (f.timeline().length) {
          <fin-chart
            [option]="f.apiladoOption()"
            (pick)="f.alPulsarDimension('date', $event)"
            height="fill"
            [ariaLabel]="f.i18n.t('dashboard.widget.stacked.ariaLabel')"
          />
        } @else {
          <fin-grafica-fantasma
            class="min-h-32 flex-1"
            tipo="barras"
            [mensaje]="f.i18n.t('dashboard.widget.empty.generic')"
            [alto]="120"
          />
        }
      }
      @case ('gauge') {
        @if (f.income() > 0) {
          <fin-chart
            [option]="f.medidorOption()"
            height="fill"
            [ariaLabel]="
              f.i18n.t('dashboard.widget.gauge.ariaLabel', {
                rate: f.tasaDeAhorro(),
                net: f.store.money(f.net()),
                income: f.store.money(f.income()),
              })
            "
          />
        } @else {
          <fin-grafica-fantasma
            class="min-h-32 flex-1"
            tipo="anillo"
            [mensaje]="f.i18n.t('dashboard.widget.gauge.empty')"
            [alto]="120"
          />
        }
      }
      @case ('heatmap') {
        @if (f.timeline().length) {
          <fin-chart
            [option]="f.intensidadOption()"
            height="fill"
            [ariaLabel]="f.i18n.t('dashboard.widget.heatmap.ariaLabel')"
          />
        } @else {
          <fin-grafica-fantasma
            class="min-h-32 flex-1"
            tipo="barras"
            [mensaje]="f.i18n.t('dashboard.widget.empty.generic')"
            [alto]="120"
          />
        }
      }
      @case ('histogram') {
        @if (f.movements().length) {
          <fin-chart
            [option]="f.histogramaOption()"
            (pick)="f.alPulsarHistograma($event)"
            height="fill"
            [ariaLabel]="f.i18n.t('dashboard.widget.histogram.ariaLabel')"
          />
        } @else {
          <fin-grafica-fantasma
            class="min-h-32 flex-1"
            tipo="barras"
            [mensaje]="f.i18n.t('dashboard.widget.empty.generic')"
            [alto]="120"
          />
        }
      }
      @case ('card') {
        <fin-kpi
          [bare]="true"
          [label]="f.measureLabel(widget())"
          [value]="f.formatMeasure(f.cardValue(widget()), widget())"
          [delta]="f.kpiTrend(widget().measure ?? 'expense')"
          [subirEsBueno]="(widget().measure ?? 'expense') !== 'expense'"
        />
      }
      @case ('table') {
        <fin-table
          [columns]="f.tableColumns()"
          [rows]="f.tableRows(widget())"
          [selectable]="false"
          [toolbar]="false"
          [pageSize]="f.filasDeWidgetTabla()"
          [tableLabel]="widget().title"
        />
      }
      @case ('indicator') {
        @if (f.movements().length) {
          <div
            class="grid min-h-0 w-full flex-1 grid-cols-[repeat(auto-fit,minmax(200px,1fr))] content-center items-center gap-x-7 gap-y-3"
          >
            <fin-chart
              class="min-h-32 min-w-0 max-w-full"
              [option]="f.widgetOption(widget())"
              height="fill"
              [ariaLabel]="widget().title"
            />
            <dl
              class="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-x-4 gap-y-2.5 [&_dd]:mt-0.5 [&_dd]:text-sm [&_dd]:font-bold [&_dd]:text-foreground [&_dt]:text-xs [&_dt]:font-semibold [&_dt]:tracking-[0.04em] [&_dt]:text-muted-foreground [&_dt]:uppercase"
            >
              <div>
                <dt>Actual</dt>
                <dd>{{ f.formatMeasure(f.cardValue(widget()), widget()) }}</dd>
              </div>
              <div>
                <dt>Meta</dt>
                <dd>{{ f.formatMeasure(widget().goalTarget ?? 0, widget()) }}</dd>
              </div>
              <div>
                <dt>Rango</dt>
                <dd>
                  {{ f.formatMeasure(widget().goalMin ?? 0, widget()) }} –
                  {{ f.formatMeasure(widget().goalMax ?? 0, widget()) }}
                </dd>
              </div>
              <div>
                <dt>Estado</dt>
                <dd>
                  <span
                    class="inline-block rounded-md border-[1.5px] px-3 py-1 text-xs font-bold"
                    [style.color]="f.indicatorStatus(widget()).color"
                    [style.border-color]="f.indicatorStatus(widget()).color"
                  >
                    {{ f.indicatorStatus(widget()).label }}
                  </span>
                </dd>
              </div>
            </dl>
          </div>
        } @else {
          <fin-grafica-fantasma
            class="min-h-32 flex-1"
            tipo="barras-horizontales"
            [mensaje]="f.i18n.t('dashboard.widget.empty.generic')"
            [alto]="120"
          />
        }
      }
      @case ('colorScale') {
        <fin-color-scale
          [value]="f.formatMeasure(f.cardValue(widget()), widget())"
          [label]="f.measureLabel(widget())"
          [min]="f.formatMeasure(widget().goalMin ?? 0, widget())"
          [target]="
            f.i18n.t('dashboard.widget.indicator.metaLabel', {
              value: f.formatMeasure(widget().goalTarget ?? 0, widget()),
            })
          "
          [max]="f.formatMeasure(widget().goalMax ?? 0, widget())"
          [pointerPercent]="f.colorScalePercent(widget())"
          [metaPercent]="f.colorScaleMetaPercent(widget())"
          [statusLabel]="f.indicatorStatus(widget()).label"
          [statusColor]="f.indicatorStatus(widget()).color"
        />
      }
      @case ('statusBars') {
        <fin-status-bars [rows]="f.statusBarsRows(widget())" [emptyText]="f.i18n.t('dashboard.widget.empty.generic')" />
      }
      @default {
        @if (f.movements().length) {
          <div class="flex min-h-0 flex-1 flex-col justify-center">
            <fin-chart
              [option]="f.widgetOption(widget())"
              height="fill"
              [ariaLabel]="widget().title"
              (pick)="f.alPulsarPunto(widget(), $event)"
            />
          </div>
        } @else {
          <fin-grafica-fantasma
            class="min-h-32 flex-1"
            tipo="barras"
            [mensaje]="f.i18n.t('dashboard.widget.empty.generic')"
            [alto]="120"
          />
        }
      }
    }
  `,
})
export class InicioWidgetCuerpoComponent {
  readonly f = inject(DashboardFachada);
  readonly widget = input.required<Widget>();
}
