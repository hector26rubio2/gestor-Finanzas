import { baseCurrency, decimalsFor } from '@core/utils/money';
import { esGasto, montoDeGasto, type Movement } from '@core/state';
import type { ChartOption } from '@ui/chart';
import type { Pedido } from '../entorno';
import { resumirDispersion } from '../estadistica-historica';
import { cifraCorta, conAlfa, ejeCategoria, ejeValor, herramientas } from '../estilo';

export const MUESTRA_MINIMA_DE_AJUSTE_NORMAL = 8;
export const LIMITE_MAXIMO_DE_INTERVALOS = 30;
const MONEDAS_GRAFICADAS = 3;

type Muestra = { moneda: string; valor: number };
type Intervalo = {
  readonly desde: number;
  readonly hasta: number;
  readonly observados: number;
  readonly teoricos: number | null;
};

function muestraDe(m: Movement, monedaBase: string): Muestra | null {
  const gasto = montoDeGasto(m);
  if (!esGasto(m) || m.status !== 'confirmed' || m.anulado || !Number.isFinite(gasto) || gasto < 0) return null;
  const moneda = m.originalCurrency?.trim().toUpperCase() || monedaBase;
  if (!/^[A-Z]{3}$/.test(moneda)) return null;
  if (m.originalAmount === undefined && moneda !== monedaBase) return null;
  const valor = m.originalAmount === undefined ? gasto : Math.abs(m.originalAmount);
  return Number.isFinite(valor) ? { moneda, valor } : null;
}

/** Aproximación de erf para la CDF de una normal estándar; no se interpreta como un riesgo futuro. */
function cdfNormalEstandar(z: number): number {
  if (z === 0) return 0.5;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return (1 + Math.sign(z) * erf) / 2;
}

function intervalosObservados(
  muestra: readonly number[],
  min: number,
  max: number,
  moneda: string,
  configurados: number | undefined,
) {
  const sugeridos = Math.ceil(Math.log2(muestra.length)) + 1;
  const meta = Math.max(
    3,
    Math.min(LIMITE_MAXIMO_DE_INTERVALOS, Number.isFinite(configurados) ? Math.round(configurados!) : sugeridos),
  );
  const unidad = 10 ** -decimalsFor(moneda);
  const ancho = Math.max(unidad, Math.ceil((max - min) / meta / unidad) * unidad);
  const cantidad = Math.max(1, Math.min(meta, Math.ceil((max - min) / ancho)));
  const observados = Array.from({ length: cantidad }, () => 0);
  for (const importe of muestra) {
    observados[Math.min(cantidad - 1, Math.max(0, Math.floor((importe - min) / ancho)))]++;
  }
  return observados.map((n, i) => ({ desde: min + i * ancho, hasta: min + (i + 1) * ancho, observados: n }));
}

function estimarNormal(desde: number, hasta: number, n: number, media: number, sigma: number): number {
  return n * Math.max(0, cdfNormalEstandar((hasta - media) / sigma) - cdfNormalEstandar((desde - media) / sigma));
}

export function distribucionHistoricaDeGastos(
  movs: readonly Movement[],
  {
    monedaBase = baseCurrency(),
    intervalos,
    ajusteNormal = false,
  }: {
    readonly monedaBase?: string;
    readonly intervalos?: number;
    readonly ajusteNormal?: boolean;
  } = {},
) {
  const grupos = new Map<string, Muestra[]>();
  let omitidos = 0;
  for (const m of movs) {
    if (!esGasto(m) || m.status !== 'confirmed' || m.anulado || montoDeGasto(m) < 0) continue;
    const observacion = muestraDe(m, monedaBase);
    if (!observacion) {
      omitidos++;
      continue;
    }
    const lista = grupos.get(observacion.moneda) ?? [];
    lista.push(observacion);
    grupos.set(observacion.moneda, lista);
  }
  const distribuciones = [...grupos].flatMap(([moneda, muestra]) => {
    const resumen = resumirDispersion({ unidad: 'moneda', valores: muestra });
    if (resumen.estado !== 'lista') {
      omitidos += muestra.length;
      return [];
    }
    const n = resumen.n;
    const valores = muestra.map((m) => m.valor).sort((a, b) => a - b);
    const sigma = resumen.muestral?.desviacion ?? null;
    const motivo = !ajusteNormal ? null : n < MUESTRA_MINIMA_DE_AJUSTE_NORMAL ? 'minimum' : !sigma ? 'constant' : null;
    const curva = ajusteNormal && motivo === null && sigma !== null;
    const bins: Intervalo[] = intervalosObservados(valores, valores[0], valores[n - 1], moneda, intervalos).map(
      (bin) => ({
        ...bin,
        teoricos: curva ? estimarNormal(bin.desde, bin.hasta, n, resumen.media, sigma) : null,
      }),
    );
    return [
      { moneda, n, media: resumen.media, sigma, varianza: resumen.muestral?.varianza ?? null, bins, motivo, curva },
    ];
  });
  distribuciones.sort((a, b) => b.n - a.n || a.moneda.localeCompare(b.moneda));
  return { distribuciones, omitidos };
}

function dineroDeMoneda(valor: number, moneda: string, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: moneda, currencyDisplay: 'symbol' }).format(
    valor,
  );
}

export function graficaDeDistribucionHistorica(pedido: Pedido): ChartOption {
  const { ctx, palette, titulo } = pedido.entorno;
  const { distribuciones, omitidos } = distribucionHistoricaDeGastos(pedido.movs, {
    intervalos: pedido.config.limit,
    ajusteNormal: pedido.config.variant === 'normalFit',
  });
  const mostradas = distribuciones.slice(0, MONEDAS_GRAFICADAS);
  const formato = (n: number) => new Intl.NumberFormat(ctx.locale, { maximumFractionDigits: 2 }).format(n);
  const nota = [
    ctx.t(
      pedido.config.variant === 'normalFit'
        ? 'charts.historicalDistribution.theory'
        : 'charts.historicalDistribution.note',
    ),
    ...(omitidos ? [ctx.t('charts.historicalDistribution.omitted', { count: omitidos })] : []),
    ...(distribuciones.length > mostradas.length ? [ctx.t('charts.historicalDistribution.additional')] : []),
  ].join(' ');
  const nombre = ctx.t(
    mostradas.length ? 'charts.historicalDistribution.title' : 'charts.historicalDistribution.empty',
  );
  const visible = ctx.t('charts.historicalDistribution.observed');
  const teorica = ctx.t('charts.historicalDistribution.expected');

  const disposicion = (apilada: boolean) => {
    const extension = 100 / Math.max(1, mostradas.length);
    const alto = 78 / Math.max(1, mostradas.length);
    const alineacion = {
      left: 8,
      top: 0,
      padding: 0,
      itemGap: 4,
      textStyle: { color: palette.text, fontSize: 12, width: 270, overflow: 'break' },
      subtextStyle: { color: palette.muted, fontSize: 12, width: 285, overflow: 'break' },
    };
    return {
      title: [
        { ...alineacion, text: nombre, subtext: nota },
        ...mostradas.map((item, i) => {
          const muestra = ctx.t('charts.historicalDistribution.sample', { currency: item.moneda, count: item.n });
          const metrica =
            item.sigma !== null
              ? ' · μ ' + formato(item.media) + ' · s ' + formato(item.sigma)
              : ' · μ ' + formato(item.media);
          const motivo = item.motivo
            ? ' · ' + ctx.t('charts.historicalDistribution.' + item.motivo, { count: MUESTRA_MINIMA_DE_AJUSTE_NORMAL })
            : '';
          return {
            ...alineacion,
            left: apilada ? '9%' : i * extension + 100 / 24 + '%',
            top: (apilada ? 21 + i * alto : 21) + '%',
            text: muestra + metrica + motivo,
            textStyle: { ...alineacion.textStyle, width: apilada ? 270 : 210, fontSize: 12 },
          };
        }),
      ],
      grid: mostradas.map((_, i) => ({
        left: apilada ? '7%' : i * extension + 100 / 24 + '%',
        width: apilada ? '91%' : extension - 6 + '%',
        top: (apilada ? 31 + i * alto : 36) + '%',
        height: (apilada ? alto - 10 : 57) + '%',
        containLabel: true,
      })),
    };
  };

  const aImporte = (n: number, moneda: string) => dineroDeMoneda(n, moneda, ctx.locale);
  const alternativa = distribuciones.flatMap((d) => {
    const estadistica = ctx.t('charts.historicalDistribution.sample', { currency: d.moneda, count: d.n });
    const detalle = [
      estadistica,
      'μ ' + aImporte(d.media, d.moneda),
      ...(d.varianza === null ? [] : ['s² ' + formato(d.varianza), 's ' + aImporte(d.sigma!, d.moneda)]),
    ].join(' · ');
    return [
      { nombre: detalle, valor: d.n },
      ...d.bins.map((bin) => ({
        nombre:
          aImporte(bin.desde, d.moneda) +
          ' – ' +
          aImporte(bin.hasta, d.moneda) +
          (bin.teoricos === null ? '' : ' · ' + teorica + ': ' + formato(bin.teoricos)),
        valor: bin.observados,
      })),
    ];
  });

  return {
    ...disposicion(false),
    media: [{ query: { maxWidth: 650 }, option: disposicion(true) }],
    aria: { enabled: true, description: nombre + '. ' + nota },
    xAxis: mostradas.map((d, i) =>
      ejeCategoria(
        palette,
        d.bins.map((bin) => cifraCorta(bin.desde) + ' – ' + cifraCorta(bin.hasta)),
        { gridIndex: i, axisLabel: { color: palette.muted, hideOverlap: true } },
      ),
    ),
    yAxis: mostradas.map((_, i) => ejeValor(palette, (v) => formato(v), { gridIndex: i, min: 0 })),
    tooltip: {
      trigger: 'item',
      renderMode: 'richText',
      formatter: (p: unknown) => {
        const { seriesIndex, dataIndex } = p as { seriesIndex: number; dataIndex: number };
        const visibles = mostradas.flatMap((d) => (d.curva ? [d, d] : [d]));
        const moneda = visibles[seriesIndex];
        const intervalo = moneda?.bins[dataIndex];
        if (!moneda || !intervalo) return '';
        return [
          aImporte(intervalo.desde, moneda.moneda) + ' – ' + aImporte(intervalo.hasta, moneda.moneda),
          visible + ': ' + formato(intervalo.observados),
          ...(intervalo.teoricos === null ? [] : [teorica + ': ' + formato(intervalo.teoricos)]),
          ...(moneda.varianza === null ? [] : ['s²: ' + formato(moneda.varianza)]),
        ].join('\n');
      },
    },
    toolbox: herramientas(palette, titulo),
    tablaAlternativa: {
      concepto: ctx.t('charts.historicalDistribution.interval'),
      filas: alternativa,
      formato,
      locale: ctx.locale,
    },
    series: mostradas.flatMap((d, i) => {
      const ejes = { xAxisIndex: i, yAxisIndex: i };
      return [
        {
          ...ejes,
          name: visible + ' · ' + d.moneda,
          type: 'bar' as const,
          barCategoryGap: '3%',
          itemStyle: { color: conAlfa(palette.accent, 0.76) },
          data: d.bins.map((bin) => bin.observados),
        },
        ...(d.curva
          ? [
              {
                ...ejes,
                name: teorica + ' · ' + d.moneda,
                type: 'line' as const,
                lineStyle: { type: 'dashed' as const, color: palette.warn, width: 2.4 },
                itemStyle: { color: palette.warn },
                showSymbol: true,
                symbol: 'diamond',
                symbolSize: 5,
                data: d.bins.map((bin) => bin.teoricos),
              },
            ]
          : []),
      ];
    }),
  };
}
