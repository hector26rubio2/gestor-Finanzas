import type { ChartOption, ChartPalette } from '@ui/chart';

export interface FilaDeBarrasComparadas {
  readonly etiqueta: string;
  readonly actual: number | null;
  readonly anterior: number | null;
}

export function barrasGemelas(
  filas: readonly FilaDeBarrasComparadas[],
  palette: ChartPalette,
  nombres: readonly [string, string],
  eje: (valor: number) => string,
  detalle: (valor: number) => string,
): ChartOption {
  return {
    grid: { left: 8, right: 22, top: 42, bottom: 12, containLabel: true },
    legend: { top: 4, textStyle: { color: palette.text } },
    tooltip: {
      trigger: 'axis',
      renderMode: 'richText',
      valueFormatter: (valor: unknown) => (typeof valor === 'number' ? detalle(valor) : '—'),
    },
    xAxis: {
      type: 'value',
      axisLabel: { color: palette.muted, formatter: eje },
      splitLine: { lineStyle: { color: palette.line } },
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: filas.map((fila) => fila.etiqueta),
      axisLabel: { interval: 0, color: palette.text, width: 170, overflow: 'truncate' },
      axisTick: { show: false },
    },
    series: [
      {
        name: nombres[0],
        type: 'bar',
        data: filas.map(({ actual }) => actual ?? '-'),
        barMaxWidth: 18,
        itemStyle: { color: palette.accent },
      },
      {
        name: nombres[1],
        type: 'bar',
        data: filas.map(({ anterior }) => anterior ?? '-'),
        barMaxWidth: 18,
        itemStyle: { color: palette.warn },
      },
    ],
  };
}
