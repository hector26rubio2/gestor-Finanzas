import { CARD_BUCKET } from '@core/api/card-buckets';
import type { Movement } from '@core/state';
import type { ChartPalette } from '@ui/chart';
import { describe, expect, it } from 'vitest';
import { definicionDe } from '../catalogo';
import type { Pedido } from '../entorno';
import { construirVisual } from '../visual';
import { cuartilesHistoricos } from './banda-historica';

const palette: ChartPalette = {
  accent: '#00f',
  danger: '#f00',
  warn: '#fa0',
  success: '#0a0',
  text: '#000',
  muted: '#555',
  line: '#ccc',
  surface: '#fff',
  categorical: ['#111'],
};

const compra = (date: string, importe: number, cambios: Partial<Movement> = {}): Movement => ({
  id: date + '-' + importe,
  date,
  amount: -importe,
  accountId: 'ahorros',
  description: 'Compra sintética',
  category: 'Mercado',
  kind: 'expense',
  effect: 'expense',
  status: 'confirmed',
  ...cambios,
});

const pedidoDe = (movs: readonly Movement[], rango?: { desde: string; hasta: string }): Pedido => ({
  config: { tipo: 'historicalBand' },
  movs,
  entorno: {
    dinero: (n) => '$' + n,
    titulo: 'Banda',
    palette,
    ctx: {
      granularidad: 'month',
      locale: 'es-CO',
      rango,
      t: (k, params) => k + (params?.['count'] ?? ''),
      nombreDeCuenta: (id) => id,
      tipoDeCuenta: () => '',
      tipoDeMovimiento: (m) => m.kind,
    },
  },
});

const deEnero = [0, 10, 20, 30, 1000, 1100].map((n) => compra('2026-01-05', n));

describe('banda histórica de compras del motor compartido', () => {
  it('calcula cuantiles interpolados sobre importes observados, sin eliminar ceros registrados', () => {
    const resultado = cuartilesHistoricos(pedidoDe(deEnero));
    expect(resultado).toEqual([
      { key: '2026-01', label: expect.any(String), muestra: 6, cuartiles: { p25: 12.5, mediana: 25, p75: 757.5 } },
    ]);
    expect(cuartilesHistoricos(pedidoDe(deEnero.slice(1)))[0].cuartiles?.p25).toBe(20);
  });

  it('excluye consumos anulados, reversos, gastos de deuda e inversión, pendientes y flujos neutros', () => {
    const fecha = '2026-01-06';
    const movimientos = [
      compra(fecha, 999, { anulado: true }),
      compra(fecha, -999, { anulado: true }),
      compra(fecha, 999, { cardBucket: CARD_BUCKET.fees }),
      compra(fecha, 999, { loanRole: 'repayment' }),
      compra(fecha, 999, { inversionId: 'inversion' }),
      compra(fecha, 999, { status: 'pending' }),
      compra(fecha, 999, { effect: 'neutral' }),
      compra(fecha, 999, { movementSubtype: 'advance' }),
      compra('2026-02-31', 999),
      compra(fecha, Infinity),
    ];
    expect(cuartilesHistoricos(pedidoDe([...deEnero, ...movimientos]))[0].muestra).toBe(6);
  });

  it('separa muestra insuficiente y ausencia y no conecta huecos con un cero', () => {
    const movs = [
      ...deEnero,
      compra('2026-02-26', 10),
      ...deEnero.map((m) => ({ ...m, date: '2026-04-06' })),
      compra('2025-12-15', 5),
    ];
    const pedido = pedidoDe(movs, { desde: '2026-01-01', hasta: '2026-04-30' });
    const periodos = cuartilesHistoricos(pedido);
    expect(periodos.map((p) => p.muestra)).toEqual([6, 1, 0, 6]);
    expect(periodos.slice(1, 3).map((p) => p.cuartiles)).toEqual([null, null]);

    expect(definicionDe('historicalBand')?.usaMedida).toBe(false);
    const opcion = construirVisual(pedido);
    const series = opcion.series as { connectNulls: boolean; data: unknown[] }[];
    expect(series.every((serie) => !serie.connectNulls)).toBe(true);
    expect(series[0].data).toEqual([12.5, null, null, 12.5]);
    expect(series[1].data).toEqual([745, null, null, 745]);
    expect(series[2].data).toEqual([
      { id: '2026-01', value: 25 },
      { id: '2026-02', value: null },
      { id: '2026-03', value: null },
      { id: '2026-04', value: 25 },
    ]);
    const tooltip = (opcion.tooltip as { formatter: (p: unknown) => string }).formatter;
    expect(tooltip([{ dataIndex: 0 }])).toContain('P75: $757.5');
    expect(tooltip([{ dataIndex: 1 }])).toContain('charts.historicalBand.empty');
    expect(tooltip([{ dataIndex: 2 }])).toContain('charts.historicalBand.noData');
    expect(opcion.tablaAlternativa?.filas).toHaveLength(2);
  });
});
