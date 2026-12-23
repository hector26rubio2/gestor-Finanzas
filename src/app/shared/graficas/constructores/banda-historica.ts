import { CARD_BUCKET } from '@core/api/card-buckets';
import { esGasto, montoDeGasto } from '@core/state';
import type { ChartOption } from '@ui/chart';
import { clavesDelRango, etiquetaDeDimension } from '../datos';
import type { Pedido } from '../entorno';
import { cifraCorta, conAlfa, ejeCategoria, ejeValor, herramientas, zoomDeTiempo } from '../estilo';

export const MUESTRA_MINIMA_DE_BANDA = 5;

interface Cuartiles {
  readonly p25: number;
  readonly mediana: number;
  readonly p75: number;
}

function percentil(ordenados: readonly number[], proporcion: number): number {
  const posicion = (ordenados.length - 1) * proporcion;
  const inferior = Math.floor(posicion);
  const superior = Math.ceil(posicion);
  return ordenados[inferior] + (ordenados[superior] - ordenados[inferior]) * (posicion - inferior);
}

const ISO_DIA = /^\d{4}-\d{2}-\d{2}$/;

function esFechaDia(fecha: string): boolean {
  if (!ISO_DIA.test(fecha)) return false;
  const valor = new Date(fecha + 'T00:00:00Z');
  return Number.isFinite(valor.getTime()) && valor.toISOString().slice(0, 10) === fecha;
}

export function cuartilesHistoricos({ movs, entorno: { ctx } }: Pedido) {
  const fechados = movs.filter((m) => esFechaDia(m.date));
  const rango =
    ctx.rango ??
    fechados.reduce(
      ({ desde, hasta }, m) => ({
        desde: m.date < desde ? m.date : desde,
        hasta: m.date > hasta ? m.date : hasta,
      }),
      { desde: fechados[0]?.date ?? '', hasta: fechados[0]?.date ?? '' },
    );
  if (!esFechaDia(rango.desde) || !esFechaDia(rango.hasta) || rango.desde > rango.hasta) return [];

  const observaciones = new Map<string, number[]>();
  for (const m of fechados) {
    if (
      m.date < rango.desde ||
      m.date > rango.hasta ||
      m.status !== 'confirmed' ||
      !esGasto(m) ||
      m.anulado ||
      m.movementSubtype ||
      m.loanRole ||
      m.inversionId ||
      m.cardBucket === CARD_BUCKET.fees
    )
      continue;
    const importe = montoDeGasto(m);
    if (!Number.isFinite(importe) || importe < 0) continue;
    const { key } = etiquetaDeDimension(m, 'date', ctx);
    const grupo = observaciones.get(key) ?? [];
    grupo.push(importe);
    observaciones.set(key, grupo);
  }

  return clavesDelRango(rango, ctx).map(({ key, label }) => {
    const grupo = observaciones.get(key) ?? [];
    let cuartiles: Cuartiles | null = null;
    if (grupo.length >= MUESTRA_MINIMA_DE_BANDA) {
      grupo.sort((a, b) => a - b);
      cuartiles = { p25: percentil(grupo, 0.25), mediana: percentil(grupo, 0.5), p75: percentil(grupo, 0.75) };
    }
    return { key, label, muestra: grupo.length, cuartiles };
  });
}

export function bandaHistorica(pedido: Pedido): ChartOption {
  const { ctx, dinero, palette, titulo } = pedido.entorno;
  const datos = cuartilesHistoricos(pedido);
  const nota = ctx.t('charts.historicalBand.note', { count: MUESTRA_MINIMA_DE_BANDA });
  const mediana = ctx.t('charts.historicalBand.median');
  const observados = datos.filter((d) => d.cuartiles);
  const nombre = ctx.t(observados.length ? 'charts.historicalBand.title' : 'charts.historicalBand.empty');

  return {
    title: {
      text: nombre,
      subtext: nota,
      left: 10,
      top: 0,
      padding: 0,
      itemGap: 4,
      textStyle: { color: palette.text, fontSize: 12, width: 280, overflow: 'break' },
      subtextStyle: { color: palette.muted, fontSize: 12, width: 280, overflow: 'break' },
    },
    aria: { enabled: true, description: nombre + '. ' + nota },
    grid: { top: 65, left: 12, right: 16, bottom: 32, containLabel: true },
    xAxis: ejeCategoria(
      palette,
      datos.map((d) => d.label),
      { boundaryGap: true },
    ),
    yAxis: ejeValor(palette, cifraCorta, { min: 0 }),
    tooltip: {
      trigger: 'axis',
      renderMode: 'richText',
      formatter: (parametros: unknown) => {
        const entrada = (parametros as readonly { dataIndex: number }[])[0];
        const periodo = datos[entrada?.dataIndex];
        if (!periodo) return '';
        if (!periodo.muestra) return periodo.label + '\n' + ctx.t('charts.historicalBand.noData');
        const muestra = ctx.t('charts.historicalBand.samples', { count: periodo.muestra });
        if (!periodo.cuartiles) return periodo.label + '\n' + muestra + '\n' + ctx.t('charts.historicalBand.empty');
        const { p25, mediana: valor, p75 } = periodo.cuartiles;
        return [
          periodo.label,
          'P25: ' + dinero(p25),
          mediana + ': ' + dinero(valor),
          'P75: ' + dinero(p75),
          muestra,
        ].join('\n');
      },
    },
    dataZoom: zoomDeTiempo(palette, datos.length),
    toolbox: herramientas(palette, titulo),
    tablaAlternativa: {
      concepto: ctx.t('dashboard.dimension.date'),
      locale: ctx.locale,
      formato: dinero,
      filas: datos.flatMap(({ label, muestra, cuartiles }) => {
        if (!cuartiles) return [];
        const rango = 'P25: ' + dinero(cuartiles.p25) + ' / P75: ' + dinero(cuartiles.p75);
        return [
          {
            nombre: label + ' | ' + rango + ' | ' + ctx.t('charts.historicalBand.samples', { count: muestra }),
            valor: cuartiles.mediana,
          },
        ];
      }),
    },
    series: [
      {
        type: 'line',
        stack: 'historical-band',
        connectNulls: false,
        showSymbol: true,
        symbol: 'rect',
        symbolSize: [7, 2],
        lineStyle: { opacity: 0 },
        itemStyle: { color: palette.accent },
        data: datos.map((d) => d.cuartiles?.p25 ?? null),
      },
      {
        type: 'line',
        stack: 'historical-band',
        connectNulls: false,
        showSymbol: true,
        symbol: 'rect',
        symbolSize: [7, 2],
        lineStyle: { opacity: 0 },
        itemStyle: { color: palette.accent },
        areaStyle: { color: conAlfa(palette.accent, 0.22) },
        data: datos.map((d) => (d.cuartiles ? d.cuartiles.p75 - d.cuartiles.p25 : null)),
      },
      {
        type: 'line',
        name: mediana,
        connectNulls: false,
        showSymbol: true,
        symbolSize: 6,
        z: 4,
        lineStyle: { color: palette.accent, width: 2.4 },
        itemStyle: { color: palette.accent },
        data: datos.map((d) => ({ id: d.key, value: d.cuartiles?.mediana ?? null })),
      },
    ],
  };
}
