import type { ChartOption } from '@ui/chart';
import { esGasto, montoDeGasto } from '@core/state';
import { etiquetaDeDimension } from '../datos';
import { dimensionDe, limiteDe, type Pedido } from '../entorno';
import { cifraCorta, ejeValor } from '../estilo';

export function impactoDeGasto(pedido: Pedido) {
  const { movs, config, entorno } = pedido;
  const grupos = new Map<string, { nombre: string; neto: number; media: number; n: number; cuadrados: number }>();
  for (const m of movs) {
    if (!esGasto(m) || m.status !== 'confirmed') continue;
    const { key, label } = etiquetaDeDimension(m, dimensionDe(config), entorno.ctx);
    const g = grupos.get(key) ?? { nombre: label, neto: 0, media: 0, n: 0, cuadrados: 0 };
    const importe = montoDeGasto(m);
    g.neto += importe;
    if (importe > 0 && !m.anulado) {
      g.n++;
      const diferencia = importe - g.media;
      g.media += diferencia / g.n;
      g.cuadrados += diferencia * (importe - g.media);
    }
    grupos.set(key, g);
  }
  return [...grupos.values()]
    .filter(({ n }) => n >= 3)
    .sort((a, b) => b.neto - a.neto || a.nombre.localeCompare(b.nombre))
    .slice(0, Math.min(30, limiteDe(config, 12)))
    .map((g) => ({
      nombre: g.nombre,
      neto: g.neto,
      desviacion: Math.sqrt(Math.max(0, g.cuadrados / g.n)),
      cantidad: g.n,
    }));
}

export function matrizDeImpacto(pedido: Pedido): ChartOption {
  const { ctx, palette, dinero } = pedido.entorno;
  const filas = impactoDeGasto(pedido);
  const tituloX = ctx.t('charts.impact.total');
  const tituloY = ctx.t('charts.impact.deviation');
  const n = ctx.t('dashboard.measure.count');
  const eje = (nombre: string, opciones: Record<string, unknown> = {}) =>
    ejeValor(palette, cifraCorta, {
      name: nombre,
      nameTextStyle: { color: palette.text },
      ...opciones,
    });
  return {
    grid: { top: 50, bottom: 50, left: 18, right: 20, containLabel: true },
    title: {
      text: ctx.t(filas.length ? 'charts.impact.help' : 'charts.impact.empty'),
      left: 12,
      textStyle: { color: palette.muted, fontSize: 12 },
    },
    xAxis: eje(tituloX, { nameLocation: 'middle', nameGap: 30 }),
    yAxis: eje(tituloY, { min: 0, nameGap: 12 }),
    tooltip: {
      trigger: 'item',
      renderMode: 'richText',
      formatter: (p: unknown) => {
        const item = p as { name?: string; value?: readonly number[] };
        const [x, y, c] = item.value ?? [];
        return item.name + '\n' + tituloX + ': ' + dinero(x) + '\n' + tituloY + ': ' + dinero(y) + '\n' + n + ': ' + c;
      },
    },
    dataZoom: [{ type: 'inside' }, { type: 'inside', yAxisIndex: 0 }],
    tablaAlternativa: {
      concepto: ctx.t('dashboard.dimension.' + dimensionDe(pedido.config)),
      filas: filas.map(({ nombre, neto, desviacion, cantidad }) => ({
        nombre: nombre + ' · ' + tituloY + ': ' + dinero(desviacion) + ' · ' + n + ': ' + cantidad,
        valor: neto,
      })),
      formato: dinero,
      locale: ctx.locale,
    },
    series: [
      {
        type: 'scatter',
        itemStyle: { color: palette.accent },
        symbolSize: (valor: number[]) => Math.min(28, 9 + 2 * Math.sqrt(valor[2])),
        label: { show: true, formatter: '{b}', position: 'top', color: palette.text },
        data: filas.map(({ nombre, neto, desviacion, cantidad }) => ({
          name: nombre,
          value: [neto, desviacion, cantidad],
        })),
      },
    ],
  };
}
