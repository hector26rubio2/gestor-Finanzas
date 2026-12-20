import type { Movement } from '@core/state';
import type { ChartPalette } from '@ui/chart';
import { describe, expect, it } from 'vitest';
import type { Pedido } from '../entorno';
import { construirVisual } from '../visual';

const palette: ChartPalette = {
  accent: '#05f',
  danger: '#f00',
  warn: '#820',
  success: '#080',
  text: '#111',
  muted: '#666',
  line: '#ddd',
  surface: '#fff',
  categorical: ['#05f'],
};
const mov = (fecha: string, amount: number): Movement => ({
  id: fecha,
  date: fecha,
  description: 'Prueba',
  accountId: 'a',
  category: 'Demo',
  kind: amount < 0 ? 'expense' : 'income',
  status: 'confirmed',
  amount,
});
const ctx: Pedido['entorno']['ctx'] = {
  locale: 'es-CO',
  granularidad: 'month',
  t: (clave, args) => (args ? clave + ':' + Object.values(args).join(',') : clave),
  nombreDeCuenta: () => 'demo',
  tipoDeCuenta: () => 'cash',
  tipoDeMovimiento: (m) => m.kind,
};
const pedido = (movs: readonly Movement[], conRango = false): Pedido => ({
  config: { tipo: 'line', variant: 'trend', dimension: 'date', measure: 'net' },
  movs,
  entorno: {
    palette,
    dinero: String,
    titulo: 'Prueba',
    ctx: conRango ? { ...ctx, rango: { desde: '2025-12-01', hasta: '2026-06-01' } } : ctx,
  },
});

describe('tendencia lineal descriptiva de periodos históricos', () => {
  it('ajusta sobre el calendario real, dibuja solo dentro de la muestra y etiqueta la recta como descriptiva', () => {
    const opcion = construirVisual(
      pedido([mov('2026-01-01', 0), mov('2026-03-03', 20), mov('2026-04-04', 30), mov('2026-05-08', 40)], true),
    );
    expect(opcion.title).toMatchObject({
      text: 'charts.variant.trend',
      subtext: 'charts.trend.sample:4 · charts.trend.fit:1\ncharts.trend.note',
    });
    expect(opcion.aria).toMatchObject({
      description: 'charts.variant.trend. charts.trend.sample:4 · charts.trend.fit:1. charts.trend.note',
    });
    expect(opcion.series).toMatchObject([
      {
        name: 'charts.trend.observed',
        connectNulls: false,
        data: [
          { value: null },
          { value: 0 },
          { value: null },
          { value: 20 },
          { value: 30 },
          { value: 40 },
          { value: null },
        ],
        markLine: { silent: true, data: [[{ coord: [1, 0] }, { coord: [5, 40] }]] },
      },
    ]);
  });

  it('usa el formato local del R² y no trata un ajuste imperfecto como predicción', () => {
    const opcion = construirVisual(
      pedido([mov('2026-01-01', 1), mov('2026-02-01', 3), mov('2026-03-01', 2), mov('2026-04-01', 4)]),
    );
    expect(opcion.title).toMatchObject({
      subtext: 'charts.trend.sample:4 · charts.trend.fit:0,64\ncharts.trend.note',
    });
  });

  it('conserva la recta constante y el tamaño, sin ningún R² para una serie sin variabilidad', () => {
    const opcion = construirVisual(
      pedido([mov('2026-01-01', 0), mov('2026-02-01', 0), mov('2026-03-01', 0), mov('2026-04-01', 0)]),
    );
    expect(opcion.title).toMatchObject({ subtext: 'charts.trend.sample:4\ncharts.trend.note' });
    expect(opcion.series).toMatchObject([{ markLine: { data: [[{ coord: [0, 0] }, { coord: [3, 0] }]] } }]);
  });

  it('la vista previa completa su propio eje; muestra aviso, no una recta, con muestra insuficiente', () => {
    const opcion = construirVisual(pedido([mov('2026-01-01', -8), mov('2026-03-07', 0), mov('2026-04-10', 14)]));
    expect(opcion.title).toMatchObject({
      text: 'charts.trend.minimum:4',
      subtext: 'charts.trend.sample:3\ncharts.trend.note',
    });
    expect(opcion.series).toMatchObject([
      {
        data: [{ value: -8 }, { value: null }, { value: 0 }, { value: 14 }],
      },
    ]);
    expect((opcion.series as Record<string, unknown>[])[0]).not.toHaveProperty('markLine');
  });
});
