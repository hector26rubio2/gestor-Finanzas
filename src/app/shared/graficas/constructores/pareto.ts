import type { ChartOption } from '@ui/chart';
import { agregar } from '../datos';
import { dimensionDe, formatoDe, type Pedido } from '../entorno';
import { cifraCorta, ejeCategoria, ejeValor, herramientas } from '../estilo';
import type { Measure } from '../modelo';

export const MEDIDAS_DE_PARETO = ['amount', 'count'] as const satisfies readonly Measure[];
export const LIMITE_PARETO = 8;
export const MIN_PARETO = 3;
export const MAX_PARETO = 20;

export function limiteDePareto(limite: number | undefined): number {
  return limite !== undefined && Number.isFinite(limite)
    ? Math.min(MAX_PARETO, Math.max(MIN_PARETO, Math.round(limite)))
    : LIMITE_PARETO;
}

export function medidaDePareto(medida?: Measure): (typeof MEDIDAS_DE_PARETO)[number] {
  return medida === 'count' ? 'count' : 'amount';
}

export function pareto(pedido: Pedido): ChartOption {
  const { config, movs, entorno } = pedido;
  const { ctx, palette } = entorno;
  const dimension = dimensionDe(config);
  const medida = medidaDePareto(config.measure);
  const formato = formatoDe({ ...pedido, config: { ...config, measure: medida } });
  const grupos = agregar(movs, dimension, medida, ctx)
    .filter((fila) => fila.value > 0 && Number.isFinite(fila.value))
    .sort((a, b) => b.value - a.value || a.key.localeCompare(b.key));
  const total = grupos.reduce((suma, grupo) => suma + grupo.value, 0);
  if (!total || !Number.isFinite(total)) return { series: [] };

  const limite = limiteDePareto(config.limit);
  const primeros = grupos.slice(0, limite);
  const resto = grupos.slice(limite);
  const visibles = resto.length
    ? [
        ...primeros,
        {
          label: ctx.t('charts.pareto.others') + ' (' + resto.length.toLocaleString(ctx.locale) + ')',
          value: resto.reduce((suma, grupo) => suma + grupo.value, 0),
        },
      ]
    : primeros;
  let acumulado = 0;
  const filas = visibles.map((fila, indice) => {
    acumulado += fila.value;
    return {
      ...fila,
      porcentaje: indice === visibles.length - 1 ? 100 : Math.min(100, (acumulado / total) * 100),
    };
  });

  const contribucion = ctx.t(medida === 'count' ? 'dashboard.measure.count' : 'charts.pareto.gross');
  const porcentajeAcumulado = ctx.t('charts.pareto.cumulative');
  const formatoPct = new Intl.NumberFormat(ctx.locale, { style: 'percent', maximumFractionDigits: 1 });
  const porcentaje = (valor: number) => formatoPct.format(valor / 100);

  return {
    grid: { top: 44, left: 14, right: 14, bottom: 16, containLabel: true },
    legend: { top: 2, data: [contribucion, porcentajeAcumulado], textStyle: { color: palette.text } },
    xAxis: ejeCategoria(
      palette,
      filas.map((fila) => fila.label),
    ),
    yAxis: [
      { ...ejeValor(palette, cifraCorta), min: 0, position: 'left' },
      { ...ejeValor(palette, porcentaje), min: 0, max: 100, position: 'right', splitLine: { show: false } },
    ],
    tooltip: {
      trigger: 'axis',
      renderMode: 'richText',
      formatter: (elementos: readonly { dataIndex: number }[]) => {
        const fila = filas[elementos[0]?.dataIndex ?? -1];
        if (!fila) return '';
        return [
          fila.label,
          contribucion + ': ' + formato(fila.value),
          porcentajeAcumulado + ': ' + porcentaje(fila.porcentaje),
        ].join('\n');
      },
    },
    color: [palette.accent, palette.warn],
    toolbox: herramientas(palette, entorno.titulo),
    series: [
      { type: 'bar', name: contribucion, data: filas.map((fila) => fila.value), barMaxWidth: 36 },
      {
        type: 'line',
        name: porcentajeAcumulado,
        yAxisIndex: 1,
        data: filas.map((fila) => fila.porcentaje),
        symbol: 'circle',
        symbolSize: 7,
      },
    ],
    tablaAlternativa: {
      concepto: ctx.t('dashboard.dimension.' + dimension),
      filas: filas.map((fila) => ({
        nombre: fila.label + ' · ' + porcentajeAcumulado + ': ' + porcentaje(fila.porcentaje),
        valor: fila.value,
      })),
      formato,
      locale: ctx.locale,
    },
  };
}
