import { computed, inject } from '@angular/core';
import { Movement, CAPABILITIES, AppStore } from '@core/state';
import { I18nService } from '@core/i18n';
import { permiteTipoDeWidget } from '@shared/graficas/permiso-de-grafica';
import { UiOption } from '@ui/select';
import { compactMoney } from '@shared/utils';
import { ChartOption, ChartThemeService } from '@ui/chart';
import {
  ContextoDeGrafica,
  opcionApilada,
  opcionDeAnillo,
  opcionDeDispersion,
  opcionDeFlujo,
  opcionDeHistograma,
  opcionDeIntensidad,
  opcionDeMedidor,
  opcionDeTendencia,
} from './graficas-fijas';
import { CategorySlice, Dimension, Measure, Scale, TimelinePoint, Widget } from '@shared/tablero/dashboard.model';
import {
  EscalaDeIndicador,
  escalaDeIndicador,
  estadoDeIndicador,
  fraccionEnEscala,
  graficaDeIndicador,
} from './indicador-de-widget';
import {
  cifraCorta,
  ContextoDeDatos,
  agregar,
  etiquetaDeDimension,
  valorDeMedida,
  TIPOS_DEL_MOTOR,
  construirVisual,
  crearContextoDeDatos,
} from '@shared/graficas';
import type { Granularidad, TipoVisual } from '@shared/graficas';
import type { ResumenDelPeriodo } from '@shared/resumen-del-periodo';

export interface FuenteDeGraficas {
  scale: () => Scale;
  range: () => { start: string; end: string };
  movements: () => readonly Movement[];
  timeline: () => readonly TimelinePoint[];
  categoryDistribution: () => readonly CategorySlice[];
  expense: () => number;
  resumen: () => ResumenDelPeriodo;
  measureOptions: () => readonly UiOption[];
}

export class DashboardVisuals {
  private readonly store = inject(AppStore);
  private readonly caps = inject(CAPABILITIES);
  private readonly i18n = inject(I18nService);
  private readonly temaGrafica = inject(ChartThemeService);

  constructor(private readonly fuente: FuenteDeGraficas) {}

  contextoDeGrafica(): ContextoDeGrafica {
    return {
      palette: this.temaGrafica.palette(),
      t: (key, params) => this.i18n.t(key, params),
      money: (value) => this.store.money(value),
      compact: (value) => compactMoney(value, this.store.preferences().locale),
    };
  }

  readonly flujoOption = computed<ChartOption>(() => opcionDeFlujo(this.contextoDeGrafica(), this.fuente.timeline()));

  readonly tendenciaOption = computed<ChartOption>(() =>
    opcionDeTendencia(this.contextoDeGrafica(), this.fuente.timeline()),
  );

  readonly dispersionOption = computed<ChartOption>(() =>
    opcionDeDispersion(this.contextoDeGrafica(), this.fuente.movements()),
  );

  readonly anilloOption = computed<ChartOption>(() =>
    opcionDeAnillo(this.contextoDeGrafica(), this.fuente.categoryDistribution(), this.fuente.expense()),
  );

  readonly apiladoOption = computed<ChartOption>(() => opcionApilada(this.contextoDeGrafica(), this.fuente.timeline()));

  readonly tasaDeAhorro = computed(() => {
    const tasa = this.fuente.resumen().tasaDeAhorro;
    return tasa === null ? null : Math.round(tasa);
  });

  readonly medidorOption = computed<ChartOption>(() =>
    opcionDeMedidor(this.contextoDeGrafica(), this.tasaDeAhorro() ?? 0),
  );

  readonly intensidadOption = computed<ChartOption>(() =>
    opcionDeIntensidad(this.contextoDeGrafica(), this.fuente.timeline()),
  );

  readonly cubetasDelHistograma = computed(() => {
    const montos = this.fuente
      .movements()
      .map((m) => Math.abs(m.amount))
      .filter((v) => v > 0);
    const max = Math.max(0, ...montos);
    const cubetas = 8;
    const ancho = max / cubetas || 1;
    const conteo = Array.from({ length: cubetas }, () => 0);
    for (const valor of montos) conteo[Math.min(cubetas - 1, Math.floor(valor / ancho))]++;
    const etiquetas = conteo.map((_, i) => `${cifraCorta(i * ancho)}–${cifraCorta((i + 1) * ancho)}`);
    return { montos, ancho, conteo, etiquetas, cubetas };
  });
  readonly histogramaOption = computed<ChartOption>(() =>
    opcionDeHistograma(this.contextoDeGrafica(), this.cubetasDelHistograma()),
  );

  private granularidadDe(widget?: Pick<Widget, 'granularity'>): Granularidad {
    if (widget?.granularity) return widget.granularity;
    return this.fuente.scale() === 'year' ? 'month' : 'day';
  }

  private contextoDeDatos(granularidad: Granularidad = this.granularidadDe()): ContextoDeDatos {
    return crearContextoDeDatos(this.store, this.i18n, granularidad);
  }

  dimensionKey(m: Movement, dim: Dimension): { key: string; label: string } {
    return etiquetaDeDimension(m, dim, this.contextoDeDatos());
  }

  measureValue(rows: readonly Movement[], measure: Measure): number {
    return valorDeMedida(rows, measure);
  }

  formatMeasure(value: number, widget: Pick<Widget, 'measure'>): string {
    return (widget.measure ?? 'expense') === 'count' ? this.store.number(Math.round(value)) : this.store.money(value);
  }

  aggregate(
    widget: Pick<Widget, 'dimension' | 'measure' | 'granularity'>,
  ): { key: string; label: string; value: number }[] {
    return agregar(
      this.fuente.movements(),
      widget.dimension ?? 'category',
      widget.measure ?? 'expense',
      this.contextoDeDatos(this.granularidadDe(widget)),
    );
  }

  private permiteGraficaDeWidget(tipo: string): boolean {
    return permiteTipoDeWidget(tipo, (permiso) => this.caps.allows(permiso));
  }

  widgetOption(widget: Widget): ChartOption {
    if (!this.permiteGraficaDeWidget(widget.type)) return { series: [] };
    if (widget.type === 'indicator') return this.indicatorOption(widget);
    if (!TIPOS_DEL_MOTOR.has(widget.type)) return { series: [] };
    const propio = this.contextoDeDatos(this.granularidadDe(widget));
    const rango = this.fuente.range();
    const conservaFechas =
      (widget.type === 'line' && widget.variant === 'trend') ||
      ['historicalBand', 'historicalDistribution', 'spendingCorrelation'].includes(String(widget.type));
    const ctx = conservaFechas ? { ...propio, rango: { desde: rango.start, hasta: rango.end } } : propio;
    return construirVisual({
      config: { ...widget, tipo: widget.type as TipoVisual },
      movs: this.fuente.movements(),
      entorno: {
        palette: this.temaGrafica.palette(),
        ctx,
        dinero: (valor) => this.store.money(valor),
        titulo: widget.title,
      },
    });
  }
  private escalaDe(widget: Widget): EscalaDeIndicador {
    return escalaDeIndicador(widget, this.cardValue(widget));
  }
  indicatorStatus(widget: Widget): { label: string; color: string } {
    const palette = this.temaGrafica.palette();
    const estado = estadoDeIndicador(this.escalaDe(widget));
    const colores = { critical: palette.danger, warning: palette.warn, good: palette.success };
    return { label: this.i18n.t(`dashboard.indicator.status.${estado}`), color: colores[estado] };
  }
  private indicatorOption(widget: Widget): ChartOption {
    const escala = this.escalaDe(widget);
    return graficaDeIndicador(escala, {
      palette: this.temaGrafica.palette(),
      colorDeEstado: this.indicatorStatus(widget).color,
      etiquetaDeMeta: this.i18n.t('dashboard.widget.indicator.metaLabel', {
        value: this.formatMeasure(escala.meta, widget),
      }),
      formatear: (valor) => this.formatMeasure(valor, widget),
    });
  }
  colorScalePercent(widget: Widget): number {
    const escala = this.escalaDe(widget);
    return fraccionEnEscala(escala, escala.valor) * 100;
  }
  colorScaleMetaPercent(widget: Widget): number {
    const escala = this.escalaDe(widget);
    return fraccionEnEscala(escala, escala.meta) * 100;
  }
  statusBarsRows(
    widget: Widget,
  ): { label: string; valueLabel: string; percent: number; tone: 'success' | 'warn' | 'danger' }[] {
    const filas = this.aggregate(widget).slice(0, 6);
    const max = Math.max(1, ...filas.map((f) => Math.abs(f.value)));
    return filas.map((f) => {
      const percent = Math.min(100, Math.max(0, (Math.abs(f.value) / max) * 100));
      const tone = percent >= 66 ? 'success' : percent >= 33 ? 'warn' : 'danger';
      return { label: f.label, valueLabel: this.formatMeasure(f.value, widget), percent, tone };
    });
  }
  cardValue(widget: Widget): number {
    return this.measureValue(this.fuente.movements(), widget.measure ?? 'expense');
  }
  measureLabel(widget: Widget): string {
    return this.fuente.measureOptions().find((o) => o.value === (widget.measure ?? 'expense'))?.label ?? '';
  }
}
