import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, computed, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent, IconName } from '@ui/icon/icon';
import { ChartComponent } from '@ui/chart/chart';
import { ChartThemeService } from '@ui/chart/chart-theme';
import { conAlfa } from '@ui/chart/color';
import { KpiGridContext } from '@ui/kpi-grid/kpi-grid';

function suavizar(serie: readonly number[], puntos: number): number[] {
  if (serie.length <= puntos) return [...serie];
  const tramo = serie.length / puntos;
  return Array.from({ length: puntos }, (_, indice) => {
    const parte = serie.slice(Math.floor(indice * tramo), Math.floor((indice + 1) * tramo));
    return parte.reduce((suma, valor) => suma + valor, 0) / Math.max(parte.length, 1);
  });
}

@Component({
  selector: 'fin-kpi',
  imports: [HlmTooltip, ChartComponent, IconComponent],
  templateUrl: './kpi.html',
  styles: `
    @container (width < 15rem) {
      [data-kpi-comparacion-compacta] {
        margin-top: auto;
        justify-content: flex-end;
        text-align: end;
      }
    }
  `,
  host: { '[class]': 'hostClass()' },
})
export class KpiComponent {
  readonly i18n = inject(I18nService);
  readonly label = input('');
  readonly labelCompacta = input('');
  readonly alineadoInicio = input(false);
  readonly comparacionCompacta = input('');
  readonly value = input('');
  readonly hint = input('');
  readonly bare = input(false);
  readonly compact = input(false);
  readonly row = input(true);
  readonly layoutRow = computed(() => this.row() && !this.bare());
  readonly hasSeries = computed(() => {
    const values = this.series();
    return values.length > 1 && Math.max(...values) !== Math.min(...values);
  });
  private readonly grid = inject(KpiGridContext, { optional: true });
  readonly icon = input<IconName | ''>('');
  readonly tone = input<'accent' | 'success' | 'danger'>('accent');
  readonly series = input<readonly number[]>([]);
  readonly delta = input<number | null>(null);
  readonly progress = input<number | null>(null);
  readonly status = input<'good' | 'warn' | 'bad' | null>(null);
  readonly caption = input('');
  readonly subirEsBueno = input(true);
  readonly comparacion = input('');
  readonly comparacionVisible = computed(() => this.comparacion() || this.i18n.t('kpi.delta.vsPrevious'));

  private readonly tema = inject(ChartThemeService);

  readonly hostClass = computed(() => {
    if (this.layoutRow())
      return '@container relative isolate flex min-h-[104px] min-w-0 flex-col justify-start gap-0.5 overflow-hidden rounded-lg border border-border bg-card px-4 py-1.5 text-foreground';
    const base = 'flex min-w-0 flex-col justify-center gap-1.5 text-foreground';
    if (this.bare()) return `${base} min-h-0 flex-1 items-center border-0 bg-transparent p-0 text-center`;
    const shape =
      this.compact() || this.grid?.compact() ? 'min-h-[50px] px-3.5 py-2.5' : 'min-h-[100px] px-5 py-[18px]';
    return `${base} ${shape} rounded-lg border border-border bg-card`;
  });
  private readonly toneEfectivo = computed(() => {
    const estado = this.status();
    if (estado === 'good') return 'success';
    if (estado === 'warn') return 'warning';
    if (estado === 'bad') return 'danger';
    return this.tone();
  });
  readonly chipClass = computed(() => {
    const tone = this.toneEfectivo();
    if (tone === 'warning') return 'bg-warning/15 text-warning';
    if (tone === 'success') return 'bg-success/15 text-success';
    if (tone === 'danger') return 'bg-destructive/15 text-destructive';
    return 'bg-accent text-primary';
  });
  readonly progressClass = computed(() => {
    const tone = this.toneEfectivo();
    if (tone === 'warning') return 'bg-warning';
    if (tone === 'success') return 'bg-success/70';
    if (tone === 'danger') return 'bg-destructive/70';
    return 'bg-primary/70';
  });
  readonly deltaClass = computed(() => {
    if (this.mejora()) return 'bg-accent text-primary';
    if (this.empeora()) return 'bg-destructive/12 text-destructive';
    return 'bg-accent text-muted-foreground';
  });

  readonly mejora = computed(() => {
    const valor = this.delta();
    return valor !== null && valor !== 0 && valor > 0 === this.subirEsBueno();
  });
  readonly empeora = computed(() => {
    const valor = this.delta();
    return valor !== null && valor !== 0 && !(valor > 0 === this.subirEsBueno());
  });
  readonly flecha = computed(() => {
    const valor = this.delta();
    if (valor === null || valor === 0) return '▬';
    return valor > 0 ? '▲' : '▼';
  });
  readonly deltaTitulo = computed(() => {
    const valor = this.delta();
    if (valor === null) return '';
    const params = { value: this.deltaTexto() };
    return valor > 0 ? this.i18n.t('kpi.delta.more', params) : this.i18n.t('kpi.delta.less', params);
  });
  readonly deltaTexto = computed(() => {
    const valor = this.delta();
    if (valor === null) return '';
    return `${Math.abs(valor).toFixed(Math.abs(valor) >= 10 ? 0 : 1)}%`;
  });

  readonly chispaOption = computed(() => {
    const palette = this.tema.palette();
    const estado = this.status();
    const color =
      estado === 'bad'
        ? palette.danger
        : estado === 'warn'
          ? palette.warn
          : estado === 'good'
            ? palette.success
            : this.empeora()
              ? palette.danger
              : this.mejora()
                ? palette.success
                : palette.accent;
    const fondo = this.layoutRow();
    const valores = fondo ? suavizar(this.series(), 14) : [...this.series()];
    return {
      grid: fondo ? { top: 4, right: 2, bottom: 3, left: 2 } : { top: 4, right: 2, bottom: 2, left: 2 },
      xAxis: {
        type: 'category' as const,
        show: true,
        boundaryGap: false,
        axisLabel: { show: false },
        axisLine: { show: false },
        axisTick: { show: false },
        data: valores.map((_, i) => i),
      },
      yAxis: fondo
        ? {
            type: 'value' as const,
            show: false,
            min: Math.min(0, ...valores),
            max: Math.max(...valores, 0) * 1.15 || 1,
          }
        : { type: 'value' as const, show: false, min: Math.min(...valores), max: Math.max(...valores, 1) },
      tooltip: { show: false },
      series: [
        {
          type: 'line' as const,
          data: valores,
          smooth: fondo ? 0.45 : 0.3,
          showSymbol: false,
          lineStyle: {
            width: fondo ? 1.5 : 1.8,
            color,
          },
          areaStyle: {
            color: {
              type: 'linear' as const,
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: conAlfa(color, fondo ? 0.22 : 0.16) },
                { offset: 1, color: conAlfa(color, 0.02) },
              ],
            },
          },
          silent: true,
        },
      ],
    };
  });
}
