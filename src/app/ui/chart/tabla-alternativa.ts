import type * as echarts from 'echarts/core';

export interface FilaDeEnlace {
  readonly origen: string;
  readonly destino: string;
  readonly valor: number;
}

export interface TablaDeEnlaces {
  readonly filas: readonly FilaDeEnlace[];
  readonly formato: (valor: number) => string;
  readonly locale: string;
}

export type ChartOption = Parameters<echarts.ECharts['setOption']>[0] & {
  readonly tablaAlternativa?: TablaDeEnlaces;
};
