import type { ChartOption } from '@ui/chart';
import { bandaHistorica } from './constructores/banda-historica';
import { barras, barrasCruzadas, barrasPolares, cascada, pictorica } from './constructores/barras';
import { arbol, mapaDeArbol, solar, torta } from './constructores/circulares';
import { graficaDeCorrelacionDeGastos } from './constructores/correlacion-de-gastos';
import { burbujasPorGrupo, cajas, dispersion, histograma, matriz } from './constructores/distribucion';
import { graficaDeDistribucionHistorica } from './constructores/distribucion-historica';
import { embudo, radar } from './constructores/indicadores';
import { areasApiladas, linea, rio } from './constructores/lineas';
import { matrizDeImpacto } from './constructores/matriz-de-impacto';
import { mapa } from './constructores/mapa';
import { pareto } from './constructores/pareto';
import { piruletas } from './constructores/piruletas';
import { cuerdas, flujos, grafo, paralelas, sankey } from './constructores/relaciones';
import { calendario, velasDeSaldo } from './constructores/tiempo';
import type { Pedido } from './entorno';
import type { TipoVisual } from './modelo';

const CONSTRUCTORES: Record<TipoVisual, (pedido: Pedido) => ChartOption> = {
  bar: (p) => barras(p, false),
  barH: (p) => barras(p, true),
  grouped: (p) => barrasCruzadas(p, 'grouped'),
  stackedBars: (p) => barrasCruzadas(p, 'stacked'),
  stacked100: (p) => barrasCruzadas(p, 'stacked100'),
  pareto,
  waterfall: cascada,
  polarBar: barrasPolares,
  pictorial: pictorica,
  custom: piruletas,
  line: (p) => linea(p, false),
  multiLine: (p) => areasApiladas(p, false, false),
  area: (p) => linea(p, true),
  stackedArea: (p) => areasApiladas(p, false),
  stackedArea100: (p) => areasApiladas(p, true),
  themeRiver: rio,
  pie: torta,
  sunburst: solar,
  treemap: mapaDeArbol,
  tree: arbol,
  sankey,
  chord: cuerdas,
  graph: grafo,
  lines: flujos,
  parallel: paralelas,
  scatterPoints: dispersion,
  bubble: burbujasPorGrupo,
  boxplot: cajas,
  histogramBins: histograma,
  historicalBand: bandaHistorica,
  historicalDistribution: graficaDeDistribucionHistorica,
  matrix: matriz,
  impactMatrix: matrizDeImpacto,
  spendingCorrelation: graficaDeCorrelacionDeGastos,
  map: mapa,
  calendar: calendario,
  candlestick: velasDeSaldo,
  funnel: embudo,
  radar,
};

export function construirVisual(pedido: Pedido): ChartOption {
  if (!pedido.movs.length) return { series: [] };
  return CONSTRUCTORES[pedido.config.tipo](pedido);
}
