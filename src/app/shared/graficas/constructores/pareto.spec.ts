import type { Movement } from '@core/state';
import { describe, expect, it } from 'vitest';
import type { ChartPalette } from '@ui/chart';
import type { Pedido } from '../entorno';
import type { ConfiguracionVisual } from '../modelo';
import { construirVisual } from '../visual';

const palette: ChartPalette = {
  accent: '#05f',
  danger: '#f00',
  warn: '#8a0',
  success: '#080',
  text: '#111',
  muted: '#666',
  line: '#ddd',
  surface: '#fff',
  categorical: ['#05f'],
};
const fila = (categoria: string, amount: number, date = '2026-12-01'): Movement => ({
  id: categoria + String(amount),
  amount,
  date,
  category: categoria,
  description: categoria,
  accountId: 'demo',
  status: 'confirmed',
  kind: amount < 0 ? 'expense' : 'income',
});
const datos: readonly Movement[] = [fila('D', -7), fila('C', -10), fila('B', -20), fila('E', -3), fila('A', -60)];
const ctx: Pedido['entorno']['ctx'] = {
  locale: 'es-CO',
  granularidad: 'month',
  t: (clave) => clave,
  nombreDeCuenta: () => 'demo',
  tipoDeCuenta: () => 'cash',
  tipoDeMovimiento: (movimiento) => movimiento.kind,
};
const configurar = (config: Partial<ConfiguracionVisual>, movs = datos): Pedido => ({
  config: { tipo: 'pareto', ...config },
  movs,
  entorno: { palette, ctx, dinero: String, titulo: 'Pareto' },
});
type Series = readonly { readonly type: string; readonly data: readonly number[]; readonly yAxisIndex?: number }[];

describe('Pareto del constructor de gráficas', () => {
  it('ordena grupos de mayor a menor, reúne los restantes y alcanza el 100% del conjunto', () => {
    const opcion = construirVisual(configurar({ limit: 3 }));
    const series = opcion.series as Series;
    expect(series[0]).toMatchObject({ type: 'bar', data: [60, 20, 10, 10] });
    expect(series[1]).toMatchObject({ type: 'line', yAxisIndex: 1, data: [60, 80, 90, 100] });
    expect(opcion.yAxis).toMatchObject([{ min: 0 }, { min: 0, max: 100 }]);
    expect(opcion.xAxis).toMatchObject({ data: ['A', 'B', 'C', 'charts.pareto.others (2)'] });
    expect(opcion.tablaAlternativa?.filas).toMatchObject([
      { nombre: expect.stringMatching(/^A.*60\s*%/u), valor: 60 },
      { nombre: expect.stringMatching(/^B.*80\s*%/u), valor: 20 },
      { nombre: expect.stringMatching(/^C.*90\s*%/u), valor: 10 },
      { nombre: expect.stringMatching(/\(2\).*100\s*%/u), valor: 10 },
    ]);
  });

  it('ordena por aporte, no por fecha, y el conteo de movimientos es distinto del importe', () => {
    const movs = [fila('X', -75, '2026-11-01'), fila('Y', -3), fila('Z', -2), fila('F', 0)];
    const opcion = construirVisual(configurar({ dimension: 'date', measure: 'count' }, movs));
    const series = opcion.series as Series;
    expect(series[0].data).toEqual([3, 1]);
    expect(series[1].data).toEqual([75, 100]);
  });

  it('no convierte el monto absoluto a saldo ni grafica porcentajes sin un denominador', () => {
    const movimientos = [fila('X', -65), fila('Y', 35)];
    expect((construirVisual(configurar({ measure: 'net' }, movimientos)).series as Series)[0].data).toEqual([65, 35]);
    expect(construirVisual(configurar({ measure: 'amount' }, [fila('X', 0)]))).toEqual({ series: [] });
  });
});
