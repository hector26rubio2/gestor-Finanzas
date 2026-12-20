import type { Movement } from '@core/state';
import type { ChartPalette } from '@ui/chart';
import { describe, expect, it } from 'vitest';
import type { Pedido } from '../entorno';
import { construirVisual } from '../visual';
import { matrizDeCorrelacionDeGastos, pearsonDeGastos } from './correlacion-de-gastos';

const serie = (valores: readonly number[]) => new Map(valores.map((v, i) => ['dia-' + i, v]));
const palette: ChartPalette = {
  accent: '#00f',
  danger: '#f00',
  warn: '#fa0',
  success: '#0a0',
  text: '#000',
  muted: '#555',
  line: '#ccc',
  surface: '#fff',
  categorical: ['#123'],
};
const gasto = (dia: number, grupo: string, valor: number, cambios: Partial<Movement> = {}): Movement => ({
  id: dia + grupo + valor,
  amount: -valor,
  accountId: grupo,
  date: '2026-12-' + String(dia).padStart(2, '0'),
  description: 'Gasto ficticio',
  category: grupo,
  kind: 'expense',
  status: 'confirmed',
  ...cambios,
});
function pedido(movs: readonly Movement[], config: Partial<Pedido['config']> = {}): Pedido {
  return {
    config: { tipo: 'spendingCorrelation', ...config },
    movs,
    entorno: {
      palette,
      ctx: {
        locale: 'es-CO',
        granularidad: 'day',
        t: (k) => k,
        nombreDeCuenta: () => 'Cuenta',
        tipoDeCuenta: (id) => (id.startsWith('tarjeta') ? 'Crédito' : 'Ahorros'),
        codigoTipoDeCuenta: (id) => (id.startsWith('tarjeta') ? 'credit' : 'savings'),
        esTarjeta: (id) => id.startsWith('tarjeta'),
        tipoDeMovimiento: (m) => m.kind,
      },
      dinero: String,
      titulo: 'Correlación de gastos',
    },
  };
}

describe('correlación histórica de gastos', () => {
  it('Pearson separa relación positiva, negativa y constante', () => {
    const a = serie([0, 1, 2, 3, 4]);
    expect(pearsonDeGastos(a, serie([5, 7, 9, 11, 13])).r).toBeCloseTo(1);
    expect(pearsonDeGastos(a, serie([20, 18, 16, 14, 12])).r).toBeCloseTo(-1);
    expect(pearsonDeGastos(a, serie([7, 7, 7, 7, 7]))).toEqual({ r: null, n: 5, estado: 'constant' });
  });

  it('cuenta un cero explícito y no inventa ceros para conseguir más pares', () => {
    const a = serie([0, 1, 2, 3, 4]);
    const b = serie([0, 2, 4, 6, 8, 20]);
    expect(pearsonDeGastos(a, b)).toMatchObject({ n: 5, estado: 'valid' });
    b.delete('dia-0');
    expect(pearsonDeGastos(a, b)).toEqual({ r: null, n: 4, estado: 'minimum' });
  });

  it('alinea por día o mes, agrega importes en moneda base y excluye pendientes y neutrales', () => {
    const filas = Array.from({ length: 5 }, (_, i) => [
      gasto(i + 1, 'Mercado', i + 1),
      gasto(i + 1, 'Comida', 20 - i, { originalCurrency: 'USD', originalAmount: i * i }),
      gasto(i + 1, 'Mercado', 200, { status: 'pending' }),
      gasto(i + 1, 'Comida', 3000, { effect: 'neutral' }),
    ]).flat();
    const diario = matrizDeCorrelacionDeGastos(pedido(filas, { granularity: 'day' }));
    expect(diario.celdas.find((p) => p.x !== p.y)?.r).toBeCloseTo(-1);
    const mensual = matrizDeCorrelacionDeGastos(pedido(filas, { granularity: 'month' }));
    expect(mensual.celdas.find((p) => p.x !== p.y)).toMatchObject({ r: null, n: 1, estado: 'minimum' });
  });

  it('el desglose usa cuentas/tarjetas reales y separa dos cuentas homónimas', () => {
    const filas = Array.from({ length: 5 }, (_, i) => [
      gasto(i + 1, 'tarjeta-a', i),
      gasto(i + 1, 'tarjeta-b', 2 * i),
      gasto(i + 1, 'ahorros', 10 - i),
    ]).flat();
    const tarjetas = matrizDeCorrelacionDeGastos(pedido(filas, { variant: 'byCard' }));
    const cuentas = matrizDeCorrelacionDeGastos(pedido(filas, { variant: 'byAccount' }));
    const tipos = matrizDeCorrelacionDeGastos(pedido(filas, { variant: 'byAccountType' }));
    expect(tarjetas.nombres).toEqual(['Cuenta (1)', 'Cuenta (2)']);
    expect(tarjetas.celdas.find((p) => p.x !== p.y)?.r).toBeCloseTo(1);
    expect(cuentas.nombres).toHaveLength(3);
    expect(tipos.nombres).toEqual(['Ahorros', 'Crédito']);
    expect(tipos.celdas.find((p) => p.x !== p.y)?.r).toBeCloseTo(-1);
  });

  it('permite contar gastos efectivos en vez de correlacionar sus montos', () => {
    const filas = Array.from({ length: 5 }, (_, i) => [
      ...Array.from({ length: i + 1 }, () => gasto(i + 1, 'A', 5)),
      ...Array.from({ length: 5 - i }, () => gasto(i + 1, 'B', 5)),
      ...Array.from({ length: 10 }, () => gasto(i + 1, 'A', 20, { anulado: true })),
    ]).flat();
    const conteos = matrizDeCorrelacionDeGastos(pedido(filas, { variant: 'byCategory', measure: 'count' }));
    expect(conteos.celdas.find((p) => p.x !== p.y)?.r).toBeCloseTo(-1);
  });

  it('el gráfico no convierte celdas sin Pearson en una correlación cero', () => {
    const filas = Array.from({ length: 6 }, (_, i) => [
      gasto(i + 1, 'regular', i),
      gasto(i + 1, 'constante', 7),
    ]).flat();
    const opcion = construirVisual(pedido(filas));
    const series = opcion.series as { type: string; data: { r: number | null; value: readonly number[] }[] }[];
    expect(series[0].type).toBe('heatmap');
    expect(series[0].data.map((d) => d.r)).toEqual([1]);
    expect(series[1].type).toBe('scatter');
    expect(series[1].data.every((d) => d.r === null && d.value.length === 2)).toBe(true);
    expect(opcion.tablaAlternativa?.filas).toHaveLength(0);
  });
});
