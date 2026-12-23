import { esGasto, montoDeGasto } from '@core/state';
import { baseCurrency, sumBy } from '@core/utils/money';
import type { ChartOption } from '@ui/chart';
import type { Pedido } from '../entorno';
import { conAlfa, ejeCategoria, herramientas } from '../estilo';

export const MUESTRA_MINIMA_DE_CORRELACION = 5;
export const MAXIMO_DE_GRUPOS_PARA_CORRELACION = 10;
type EstadoDelPar = 'valid' | 'minimum' | 'constant' | 'numeric';

interface SerieDeGasto {
  readonly id: string;
  readonly nombre: string;
  readonly importes: Map<string, number>;
}

export interface CorrelacionEntrePeriodos {
  readonly r: number | null;
  readonly n: number;
  readonly estado: EstadoDelPar;
}

/** Pearson por pares completos. Un cero registrado cuenta; el periodo no observado no. */
export function pearsonDeGastos(
  a: ReadonlyMap<string, number>,
  b: ReadonlyMap<string, number>,
): CorrelacionEntrePeriodos {
  let n = 0;
  let mediaX = 0;
  let mediaY = 0;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const [periodo, x] of a) {
    const y = b.get(periodo);
    if (y === undefined || !Number.isFinite(x) || !Number.isFinite(y)) continue;
    n++;
    const dx = x - mediaX;
    const dy = y - mediaY;
    mediaX += dx / n;
    mediaY += dy / n;
    sxx += dx * (x - mediaX);
    syy += dy * (y - mediaY);
    sxy += dx * (y - mediaY);
  }
  if (n < MUESTRA_MINIMA_DE_CORRELACION) return { r: null, n, estado: 'minimum' };
  if (![sxx, syy, sxy].every(Number.isFinite)) return { r: null, n, estado: 'numeric' };
  if (sxx <= 0 || syy <= 0) return { r: null, n, estado: 'constant' };
  const r = sxy / Math.sqrt(sxx) / Math.sqrt(syy);
  return Number.isFinite(r)
    ? { r: Math.max(-1, Math.min(1, r)), n, estado: 'valid' }
    : { r: null, n, estado: 'numeric' };
}

export function matrizDeCorrelacionDeGastos({ movs, config, entorno: { ctx } }: Pedido) {
  const moneda = baseCurrency();
  const diario = (config.granularity ?? ctx.granularidad) === 'day';
  const porTarjeta = config.variant === 'byCard';
  const porCuenta = config.variant === 'byAccount';
  const porTipo = config.variant === 'byAccountType';
  const cantidadDeGastos = config.measure === 'count';
  const todas = new Map<string, SerieDeGasto>();
  const canonica = /^\d{4}-\d{2}-\d{2}$/;
  for (const m of movs) {
    if (m.status !== 'confirmed' || !esGasto(m) || !canonica.test(m.date)) continue;
    const fecha = new Date(m.date + 'T00:00:00Z');
    if (!Number.isFinite(+fecha) || fecha.toISOString().slice(0, 10) !== m.date) continue;
    if (ctx.rango && (m.date < ctx.rango.desde || m.date > ctx.rango.hasta)) continue;
    const monto = montoDeGasto(m);
    if (!Number.isFinite(monto)) continue;
    const cuenta = m.accountId;
    const tipo = porTipo ? ctx.codigoTipoDeCuenta?.(cuenta) : undefined;
    if ((porTarjeta && (!cuenta || !ctx.esTarjeta?.(cuenta))) || (porCuenta && !cuenta) || (porTipo && !tipo)) continue;
    const categoria = m.category || ctx.t('movements.fallback.noCategory');
    const id = porTipo ? tipo! : porTarjeta || porCuenta ? cuenta : categoria;
    const nombre = porTipo
      ? ctx.tipoDeCuenta(cuenta)
      : porTarjeta || porCuenta
        ? ctx.nombreDeCuenta(cuenta)
        : categoria;
    const serie = todas.get(id) ?? { id, nombre, importes: new Map<string, number>() };
    const periodo = diario ? m.date : m.date.slice(0, 7);
    // La cifra base del movimiento ya incorpora su conversión registrada; los reversos cambian el neto del periodo.
    const anterior = serie.importes.get(periodo) ?? 0;
    const valor = cantidadDeGastos
      ? anterior + (!m.anulado && monto >= 0 ? 1 : 0)
      : sumBy([anterior, monto], (v) => v, moneda);
    serie.importes.set(periodo, valor);
    todas.set(id, serie);
  }
  const limite = Math.min(MAXIMO_DE_GRUPOS_PARA_CORRELACION, Math.max(2, Math.round(config.limit || 8)));
  const visibles = [...todas.values()]
    .sort((a, b) => b.importes.size - a.importes.size || a.nombre.localeCompare(b.nombre) || a.id.localeCompare(b.id))
    .slice(0, limite);
  const ocurrencias = new Map<string, number>();
  const homonimos = new Map<string, number>();
  for (const s of visibles) homonimos.set(s.nombre, (homonimos.get(s.nombre) ?? 0) + 1);
  const nombres = visibles.map((s) => {
    const numero = (ocurrencias.get(s.nombre) ?? 0) + 1;
    ocurrencias.set(s.nombre, numero);
    return homonimos.get(s.nombre)! > 1 ? s.nombre + ' (' + numero + ')' : s.nombre;
  });
  const celdas = visibles.flatMap((y, yi) =>
    visibles.map((x, xi) => ({ x: xi, y: yi, ...pearsonDeGastos(x.importes, y.importes) })),
  );
  return { nombres, celdas, diario, moneda, cantidadDeGastos, omitidos: todas.size - visibles.length };
}

export function graficaDeCorrelacionDeGastos(pedido: Pedido): ChartOption {
  const { ctx, palette, titulo } = pedido.entorno;
  const { nombres, celdas, diario, moneda, cantidadDeGastos, omitidos } = matrizDeCorrelacionDeGastos(pedido);
  const formato = (n: number) => n.toLocaleString(ctx.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const periodo = ctx.t(diario ? 'charts.granularity.day' : 'charts.granularity.month');
  const nota = [
    ctx.t(cantidadDeGastos ? 'charts.spendingCorrelation.noteCount' : 'charts.spendingCorrelation.note', {
      count: MUESTRA_MINIMA_DE_CORRELACION,
      period: periodo,
      currency: moneda,
    }),
    ...(omitidos ? [ctx.t('charts.spendingCorrelation.omitted', { count: omitidos })] : []),
  ].join(' ');
  const buenos = celdas.filter((celda) => celda.r !== null);
  const ausentes = celdas.filter((celda) => celda.r === null);
  const encabezado = ctx.t(
    nombres.length < 2 ? 'charts.spendingCorrelation.empty' : 'charts.spendingCorrelation.title',
  );
  const dato = (x: number, y: number, r: number | null, n: number, estado: EstadoDelPar) => ({
    value: r === null ? [x, y] : [x, y, r],
    n,
    estado,
    r,
  });
  return {
    title: {
      text: encabezado,
      subtext: nota,
      left: 12,
      top: 2,
      padding: 0,
      itemGap: 4,
      textStyle: { color: palette.text, fontSize: 12, width: 300, overflow: 'break' },
      subtextStyle: { color: palette.muted, fontSize: 12, width: 310, overflow: 'break' },
    },
    aria: { enabled: true, description: encabezado + '. ' + nota },
    grid: { top: 73, left: 18, right: 14, bottom: 50, containLabel: true },
    xAxis: ejeCategoria(palette, nombres, {
      axisLabel: { width: 82, overflow: 'truncate', color: palette.muted, rotate: 25 },
    }),
    yAxis: ejeCategoria(palette, nombres, { axisLabel: { width: 88, overflow: 'truncate', color: palette.muted } }),
    visualMap: {
      min: -1,
      max: 1,
      dimension: 2,
      seriesIndex: 0,
      calculable: false,
      orient: 'horizontal',
      left: 'center',
      bottom: 2,
      itemHeight: 135,
      text: ['+1', '−1'],
      inRange: { color: [conAlfa(palette.danger, 0.65), palette.surface, conAlfa(palette.success, 0.65)] },
      textStyle: { color: palette.muted },
    },
    tooltip: {
      trigger: 'item',
      renderMode: 'richText',
      formatter: (p: unknown) => {
        const { data } = p as { data?: ReturnType<typeof dato> };
        if (!data) return '';
        const [x, y] = data.value;
        return [
          nombres[x] + ' × ' + nombres[y],
          data.r === null ? ctx.t('charts.spendingCorrelation.' + data.estado) : 'r = ' + formato(data.r),
          ctx.t('charts.spendingCorrelation.pairs', { count: data.n }),
        ].join('\n');
      },
    },
    toolbox: herramientas(palette, titulo),
    tablaAlternativa: {
      concepto: ctx.t('charts.spendingCorrelation.title'),
      locale: ctx.locale,
      formato,
      filas: buenos
        .filter((c) => c.x < c.y)
        .map((c) => ({
          nombre:
            nombres[c.x] + ' × ' + nombres[c.y] + ' · ' + ctx.t('charts.spendingCorrelation.pairs', { count: c.n }),
          valor: c.r!,
        })),
    },
    series: [
      {
        type: 'heatmap',
        label: { show: true, color: palette.text, formatter: (p: { value: number[] }) => formato(p.value[2]) },
        data: buenos.map((c) => dato(c.x, c.y, c.r, c.n, c.estado)),
      },
      {
        type: 'scatter',
        symbol: 'roundRect',
        symbolSize: 19,
        itemStyle: { color: 'transparent' },
        label: { show: true, formatter: '—', color: palette.muted },
        data: ausentes.map((c) => dato(c.x, c.y, null, c.n, c.estado)),
      },
    ],
  };
}
