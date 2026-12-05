import { type ChartOption, MAPA_DE_ZONAS, ZONAS_DEL_MAPA } from '@ui/chart';
import { agregar } from '@shared/graficas/datos';
import { Pedido, dimensionDe, formatoDe, limiteDe, medidaDe, tablaDeValores } from '@shared/graficas/entorno';
import { cifraCorta, conAlfa, herramientas } from '@shared/graficas/estilo';

interface ZonaPintada {
  readonly data?: { readonly id?: string; readonly value?: number };
}

export function mapa(pedido: Pedido): ChartOption {
  const { config, movs, entorno } = pedido;
  const { palette } = entorno;
  const formato = formatoDe(pedido);
  const dimension = dimensionDe(config);
  const limite = Math.min(limiteDe(config, ZONAS_DEL_MAPA.length), ZONAS_DEL_MAPA.length);
  const filas = agregar(movs, dimension, medidaDe(config), entorno.ctx).slice(0, limite);
  const valores = filas.map((fila) => fila.value);
  return {
    tooltip: {
      trigger: 'item' as const,
      formatter: (p: ZonaPintada) => (p.data?.id ? `${p.data.id}<br/><b>${formato(p.data.value ?? 0)}</b>` : ''),
    },
    visualMap: {
      min: Math.min(0, ...valores),
      max: Math.max(1, ...valores),
      orient: 'horizontal' as const,
      left: 'center',
      bottom: 0,
      itemHeight: 160,
      text: [cifraCorta(Math.max(1, ...valores)), cifraCorta(Math.min(0, ...valores))],
      textStyle: { color: palette.muted },
      inRange: { color: [conAlfa(palette.accent, 0.12), conAlfa(palette.accent, 0.4), conAlfa(palette.accent, 0.7)] },
    },
    toolbox: herramientas(palette, entorno.titulo),
    tablaAlternativa: tablaDeValores(pedido, dimension, filas),
    series: [
      {
        type: 'map' as const,
        map: MAPA_DE_ZONAS,
        aspectScale: 1,
        top: 28,
        bottom: 36,
        label: {
          show: true,
          color: palette.text,
          fontSize: 10,
          overflow: 'truncate' as const,
          width: 62,
          formatter: (p: ZonaPintada) => p.data?.id ?? '',
        },
        itemStyle: { areaColor: 'transparent', borderColor: palette.line, borderWidth: 1.5 },
        emphasis: { label: { color: palette.text }, itemStyle: { areaColor: conAlfa(palette.warn, 0.4) } },
        select: { disabled: true },
        data: filas.map((fila, i) => ({ name: ZONAS_DEL_MAPA[i], id: fila.label, value: fila.value })),
      },
    ],
  } as unknown as ChartOption;
}
