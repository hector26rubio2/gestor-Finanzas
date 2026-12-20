export const ESTADISTICA_BASE = [
  { id: 'estadistica:banda', cols: 6, height: 320, titulo: 'charts.type.historicalBand' },
  { id: 'estadistica:tendencia', cols: 6, height: 320, titulo: 'dashboard.stats.trend' },
  { id: 'estadistica:campana', cols: 12, height: 320, titulo: 'charts.variant.normalFit' },
  { id: 'estadistica:caja', cols: 12, height: 440, titulo: 'dashboard.stats.cashProjection' },
  { id: 'estadistica:comparacion', cols: 12, height: 360, titulo: 'dashboard.stats.compare.title' },
] as const;
