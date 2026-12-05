import type { ChartOption } from '@ui/chart';
import { agregar } from '@shared/graficas/datos';
import { Pedido, dimensionDe, formatoDe, limiteDe, medidaDe, tablaDeValores } from '@shared/graficas/entorno';
import { cifraCorta, ejeCategoria, ejeValor, herramientas } from '@shared/graficas/estilo';

interface ApiDeDibujo {
  value(eje: number): number;
  coord(punto: readonly number[]): number[];
  visual(clave: 'color'): string;
}

function dibujoDePiruleta(horizontal: boolean) {
  return (_: unknown, api: ApiDeDibujo) => {
    const punto = [api.value(0), api.value(1)];
    const [x, y] = api.coord(punto);
    const [x0, y0] = api.coord(horizontal ? [0, punto[1]] : [punto[0], 0]);
    const color = api.visual('color');
    return {
      type: 'group' as const,
      children: [
        { type: 'line' as const, shape: { x1: x0, y1: y0, x2: x, y2: y }, style: { stroke: color, lineWidth: 3 } },
        { type: 'circle' as const, shape: { cx: x, cy: y, r: 8 }, style: { fill: color } },
      ],
    };
  };
}

export function piruletas(pedido: Pedido): ChartOption {
  const { config, movs, entorno } = pedido;
  const { palette } = entorno;
  const formato = formatoDe(pedido);
  const dimension = dimensionDe(config);
  const filas = agregar(movs, dimension, medidaDe(config), entorno.ctx).slice(0, limiteDe(config, 12));
  const horizontal = config.variant === 'horizontal';
  const categorias = ejeCategoria(
    palette,
    filas.map((fila) => fila.label),
    horizontal ? { inverse: true } : {},
  );
  const valores = ejeValor(palette, cifraCorta);
  return {
    grid: { top: 36, right: 18, bottom: 12, left: 12, containLabel: true },
    xAxis: horizontal ? valores : categorias,
    yAxis: horizontal ? categorias : valores,
    tooltip: {
      trigger: 'item' as const,
      formatter: (p: { name: string; dataIndex: number }) =>
        `${p.name}<br/><b>${formato(filas[p.dataIndex].value)}</b>`,
    },
    toolbox: herramientas(palette, entorno.titulo),
    tablaAlternativa: tablaDeValores(pedido, dimension, filas),
    series: [
      {
        type: 'custom' as const,
        renderItem: dibujoDePiruleta(horizontal),
        encode: { x: 0, y: 1 },
        itemStyle: { color: palette.accent },
        data: filas.map((fila, i) => ({ name: fila.label, value: horizontal ? [fila.value, i] : [i, fila.value] })),
      },
    ],
  } as unknown as ChartOption;
}
