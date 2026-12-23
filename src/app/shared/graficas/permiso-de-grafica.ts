import { P } from '@core/modelo';
import { definicionDe } from './catalogo';
import type { GrupoVisual } from './modelo';

const POR_GRUPO: Readonly<Record<GrupoVisual, string>> = {
  barras: P.graficas.familias.barras,
  lineas: P.graficas.familias.lineas,
  circulares: P.graficas.familias.circulares,
  jerarquicas: P.graficas.familias.jerarquia,
  relaciones: P.graficas.familias.relaciones,
  distribucion: P.graficas.familias.distribuciones,
  tiempo: P.graficas.familias.tiempo,
  indicadores: P.graficas.familias.indicadores,
};

export function permiteTipoDeGrafica(tipo: string, permite: (permiso: string) => boolean): boolean {
  const visual = definicionDe(tipo);
  return visual !== undefined && permite(POR_GRUPO[visual.grupo]);
}

const FAMILIAS_DE_WIDGETS_HEREDADOS = new Map<string, GrupoVisual>([
  ['flow', 'lineas'],
  ['trend', 'lineas'],
  ['categories', 'circulares'],
  ['accounts', 'barras'],
  ['donut', 'circulares'],
  ['stacked', 'barras'],
  ['heatmap', 'distribucion'],
  ['gauge', 'indicadores'],
  ['histogram', 'distribucion'],
  ['indicator', 'indicadores'],
  ['card', 'indicadores'],
  ['colorScale', 'indicadores'],
  ['statusBars', 'barras'],
]);

export function permiteTipoDeWidget(tipo: string, permite: (permiso: string) => boolean): boolean {
  if (tipo === 'table') return true;
  const familia = FAMILIAS_DE_WIDGETS_HEREDADOS.get(tipo);
  return familia ? permite(POR_GRUPO[familia]) : permiteTipoDeGrafica(tipo, permite);
}
