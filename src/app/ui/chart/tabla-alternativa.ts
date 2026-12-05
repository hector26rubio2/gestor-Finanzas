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

export interface FilaDeValor {
  readonly nombre: string;
  readonly valor: number;
}

export interface TablaDeValores {
  readonly concepto: string;
  readonly filas: readonly FilaDeValor[];
  readonly formato: (valor: number) => string;
  readonly locale: string;
}

export type TablaAlternativa = TablaDeEnlaces | TablaDeValores;

export type ChartOption = Parameters<echarts.ECharts['setOption']>[0] & {
  readonly tablaAlternativa?: TablaAlternativa;
};
