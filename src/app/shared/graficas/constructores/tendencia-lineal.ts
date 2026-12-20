import type { ChartOption } from '@ui/chart';
import { agregar, etiquetaDeDimension } from '../datos';
import { formatoDe, medidaDe, type Pedido } from '../entorno';
import { N_MINIMO_REGRESION, regresionHistorica } from '../estadistica-historica';
import { cifraCorta, ejeCategoria, ejeValor, herramientas, zoomDeTiempo } from '../estilo';

export const MUESTRA_MINIMA_DE_TENDENCIA = N_MINIMO_REGRESION;

export function lineaConTendencia(pedido: Pedido): ChartOption {
  const { movs, config, entorno } = pedido;
  const { ctx, palette } = entorno;
  const formato = formatoDe(pedido);
  const fechas = movs.reduce(
    (rango, m) => ({
      desde: m.date < rango.desde ? m.date : rango.desde,
      hasta: m.date > rango.hasta ? m.date : rango.hasta,
    }),
    { desde: movs[0]?.date ?? '', hasta: movs[0]?.date ?? '' },
  );

  // La vista previa no recibe un rango: se completa el calendario entre sus propios extremos.
  const datos = agregar(movs, 'date', medidaDe(config), ctx.rango ? ctx : { ...ctx, rango: fechas });
  const presentes = new Set(movs.map((m) => etiquetaDeDimension(m, 'date', ctx).key));
  const valores = datos.map((fila) => (presentes.has(fila.key) && Number.isFinite(fila.value) ? fila.value : null));
  const ajuste = regresionHistorica({ unidad: 'numero', valores });
  const recta = ajuste.estado === 'lista' ? ajuste : null;
  const nota = ctx.t('charts.trend.note');
  const titulo = recta
    ? ctx.t('charts.variant.trend')
    : ajuste.estado === 'muestraInsuficiente' || ajuste.estado === 'sinDatos'
      ? ctx.t('charts.trend.minimum', { count: MUESTRA_MINIMA_DE_TENDENCIA })
      : ctx.t('charts.trend.unavailable');
  const muestra = recta?.n ?? (ajuste.estado === 'muestraInsuficiente' ? ajuste.n : null);
  const resumen = [
    muestra === null ? '' : ctx.t('charts.trend.sample', { count: muestra.toLocaleString(ctx.locale) }),
    recta?.rCuadrado != null
      ? ctx.t('charts.trend.fit', {
          value: recta.rCuadrado.toLocaleString(ctx.locale, { maximumFractionDigits: 3 }),
        })
      : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const min = recta ? Math.min(recta.primero.valor, recta.ultimo.valor) : undefined;
  const max = recta ? Math.max(recta.primero.valor, recta.ultimo.valor) : undefined;
  const minimoObservado = valores.reduce<number>((limite, valor) => Math.min(limite, valor ?? limite), 0);
  const maximoObservado = valores.reduce<number>((limite, valor) => Math.max(limite, valor ?? limite), 0);

  return {
    title: {
      text: titulo,
      subtext: resumen ? resumen + '\n' + nota : nota,
      left: 12,
      top: 0,
      padding: 0,
      itemGap: 3,
      textStyle: { color: palette.text, fontSize: 12, width: 260, overflow: 'break' },
      subtextStyle: { color: palette.muted, fontSize: 10, width: 260, overflow: 'break' },
    },
    grid: { top: resumen ? 70 : 56, right: 18, bottom: 34, left: 12, containLabel: true },
    xAxis: ejeCategoria(
      palette,
      datos.map((fila) => fila.label),
      { boundaryGap: false },
    ),
    yAxis: ejeValor(palette, cifraCorta, {
      ...(min !== undefined && min < minimoObservado ? { min } : {}),
      ...(max !== undefined && max > maximoObservado ? { max } : {}),
    }),
    tooltip: {
      trigger: 'axis',
      valueFormatter: (valor: unknown) =>
        typeof valor === 'number' && Number.isFinite(valor) ? formato(valor) : ctx.t('charts.trend.missing'),
    },
    aria: { enabled: true, description: [titulo, resumen, nota].filter(Boolean).join('. ') },
    dataZoom: zoomDeTiempo(palette, datos.length),
    toolbox: herramientas(palette, entorno.titulo),
    series: [
      {
        type: 'line',
        name: ctx.t('charts.trend.observed'),
        connectNulls: false,
        showSymbol: true,
        symbolSize: 6,
        lineStyle: { color: palette.accent, width: 2.4 },
        itemStyle: { color: palette.accent },
        data: datos.map((fila, indice) => ({ value: valores[indice], id: fila.key })),
        ...(recta
          ? {
              // Marca descriptiva sin datos de serie: no se exporta como un movimiento ni ofrece trazabilidad falsa.
              markLine: {
                silent: true,
                animation: false,
                symbol: 'none',
                label: { formatter: ctx.t('charts.variant.trend'), color: palette.muted, position: 'insideEndTop' },
                lineStyle: { type: 'dashed', color: palette.warn, width: 2 },
                data: [
                  [
                    { coord: [recta.primero.indice, recta.primero.valor] },
                    { coord: [recta.ultimo.indice, recta.ultimo.valor] },
                  ],
                ],
              },
            }
          : {}),
      },
    ],
  };
}
