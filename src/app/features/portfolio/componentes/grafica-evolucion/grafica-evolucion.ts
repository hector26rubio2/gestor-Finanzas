import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FinanceApiClient } from '@core/api';
import { I18nService } from '@core/i18n';
import { AppStore } from '@core/state';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChartCardComponent, ChartThemeService, type ChartOption } from '@ui/chart';
import { forkJoin, from, mergeMap, toArray } from 'rxjs';
import { evolucionDeCartera, type CorteDeCartera } from '../../dominio/evolucion-de-cartera';

@Component({
  selector: 'fin-cartera-evolucion',
  imports: [ChartCardComponent, HlmButton],
  host: { class: 'block h-full min-w-0', 'data-slot': 'evolucion-de-cartera' },
  template: `
    <fin-chart-card
      [title]="i18n.t('portfolio.chart.evolution')"
      [description]="i18n.t('portfolio.chart.evolutionHint', { currency: moneda() })"
      [option]="opcion()"
      [hasData]="puntos().length > 0"
      [empty]="
        i18n.t(
          estado() === 'cargando'
            ? 'skeleton.loading'
            : estado() === 'error'
              ? 'workspace.investment.history.loadFailed'
              : 'portfolio.chart.empty'
        )
      "
      [height]="alto()"
    >
      @if (estado() === 'error') {
        <button finChartAcciones hlmBtn variant="ghost" size="sm" type="button" (click)="reintentar()">
          {{ i18n.t('table.error.retry') }}
        </button>
      }
    </fin-chart-card>
  `,
})
export class CarteraEvolucionComponent {
  readonly alto = input<number | 'fill'>('fill');
  protected readonly i18n = inject(I18nService);
  private readonly api = inject(FinanceApiClient);
  private readonly store = inject(AppStore);
  private readonly tema = inject(ChartThemeService);
  protected readonly moneda = this.store.baseCurrency;
  protected readonly estado = signal<'cargando' | 'listo' | 'error'>('cargando');
  protected readonly puntos = signal<CorteDeCartera[]>([]);
  private readonly intentos = signal(0);

  constructor() {
    effect((limpiar) => {
      this.intentos();
      const org = this.store.organization()?.id;
      const moneda = this.moneda();
      const hoy = this.store.hoy();
      const ids = this.store
        .data()
        .investments.filter((i) => i.currency === moneda)
        .map((i) => i.id);
      this.puntos.set([]);
      if (!org || !ids.length) {
        this.estado.set('listo');
        return;
      }
      this.estado.set('cargando');
      const consulta = from(ids)
        .pipe(
          mergeMap(
            (id) =>
              forkJoin({
                operaciones: this.api.investmentOperations(id),
                valorizaciones: this.api.investmentValuations(id),
              }),
            4,
          ),
          toArray(),
        )
        .subscribe({
          next: (historiales) => {
            this.puntos.set(evolucionDeCartera(historiales, hoy, moneda));
            this.estado.set('listo');
          },
          error: () => this.estado.set('error'),
        });
      limpiar(() => consulta.unsubscribe());
    });
  }

  protected reintentar(): void {
    this.intentos.update((n) => n + 1);
  }

  protected readonly opcion = computed<ChartOption>(() => {
    const puntos = this.puntos();
    const tema = this.tema.palette();
    const moneda = this.moneda();
    const locale = this.store.preferences().locale;
    const fecha = new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' });
    const compacto = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
    return {
      grid: { top: 48, bottom: 8, left: 10, right: 14, containLabel: true },
      legend: { top: 0, textStyle: { color: tema.muted } },
      tooltip: {
        trigger: 'axis',
        valueFormatter: (valor: unknown) => (typeof valor === 'number' ? this.store.money(valor, moneda) : '—'),
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: puntos.map((p) => fecha.format(new Date(p.fecha))),
        axisLabel: { color: tema.muted, hideOverlap: true },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: tema.muted, formatter: (v: number) => compacto.format(v) },
        splitLine: { lineStyle: { color: tema.line } },
      },
      series: [
        {
          type: 'line',
          name: this.i18n.t('portfolio.chart.netContributions'),
          data: puntos.map((p) => p.aportes),
          itemStyle: { color: tema.accent },
          showSymbol: true,
        },
        {
          type: 'line',
          name: this.i18n.t('portfolio.chart.recordedValue'),
          data: puntos.map((p) => p.valor),
          itemStyle: { color: tema.success },
          showSymbol: true,
          connectNulls: false,
        },
      ],
    };
  });
}
