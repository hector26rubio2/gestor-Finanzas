import type { Movement } from '@core/state';
import type { ChartPalette } from '@ui/chart';
import { BarChart, LineChart } from 'echarts/charts';
import { AriaComponent, GridComponent, TitleComponent, ToolboxComponent, TooltipComponent } from 'echarts/components';
import { init, use } from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { describe, expect, it } from 'vitest';
import { definicionDe } from '../catalogo';
import type { Pedido } from '../entorno';
import { construirVisual } from '../visual';
import { distribucionHistoricaDeGastos } from './distribucion-historica';

const gasto = (valor: number, extra: Partial<Movement> = {}): Movement => ({
  id: String(valor),
  amount: -valor,
  date: '2026-12-15',
  accountId: 'banco-ficticio',
  description: 'Gasto ficticio',
  category: 'Mercado',
  kind: 'expense',
  status: 'confirmed',
  ...extra,
});

const casosMoneda = [20, 40, 40, 40, 50, 50, 70, 90].map((valor) => gasto(valor));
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

function construir(movs: readonly Movement[], variant = 'normalFit') {
  const entorno: Pedido['entorno'] = {
    palette,
    ctx: {
      locale: 'es-CO',
      granularidad: 'month',
      t: (k) => k,
      nombreDeCuenta: String,
      tipoDeCuenta: () => 'Banco',
      tipoDeMovimiento: (m) => m.kind,
    },
    dinero: String,
    titulo: 'Distribución histórica',
  };
  return construirVisual({ config: { tipo: 'historicalDistribution', variant }, movs, entorno });
}

describe('distribución histórica de gastos', () => {
  it('cuenta importes originales en paneles independientes y marca montos extranjeros sin original como omitidos', () => {
    const filas = [
      gasto(5000, { originalCurrency: 'Cop' }),
      gasto(40_000, { originalCurrency: ' usd ', originalAmount: -10 }),
      gasto(36_000, { originalCurrency: 'USD', originalAmount: 9 }),
      gasto(24_000, { originalCurrency: 'USD' }),
      gasto(0),
      gasto(5000, { status: 'pending' }),
      gasto(5000, { anulado: true }),
      gasto(5000, { effect: 'neutral' }),
      gasto(-5000),
      gasto(5000, { effect: 'income' }),
    ];
    const { distribuciones, omitidos } = distribucionHistoricaDeGastos(filas, {
      monedaBase: 'COP',
      ajusteNormal: true,
    });
    expect(distribuciones.map(({ moneda, n, media, motivo }) => [moneda, n, media, motivo])).toEqual([
      ['COP', 2, 2500, 'minimum'],
      ['USD', 2, 9.5, 'minimum'],
    ]);
    expect(omitidos).toBe(1);
    expect(distribuciones[1].bins[0].desde).toBe(9);
  });

  it('no poda atípicos ni pierde la observación en el extremo superior', () => {
    const muestra = [...casosMoneda, gasto(1_000_000)];
    const [resultado] = distribucionHistoricaDeGastos(muestra, { monedaBase: 'COP', intervalos: 5 }).distribuciones;
    expect(resultado.bins.at(-1)?.hasta).toBeGreaterThanOrEqual(1_000_000);
    expect(resultado.bins.at(-1)?.observados).toBe(1);
    expect(resultado.bins.reduce((total, intervalo) => total + intervalo.observados, 0)).toBe(muestra.length);
    expect(resultado.curva).toBe(false);
    expect(resultado.bins.every((b) => b.teoricos === null)).toBe(true);
  });

  it('escala la curva a la cantidad esperada por intervalo, no a densidad ni riesgo', () => {
    const [resultado] = distribucionHistoricaDeGastos(casosMoneda, {
      monedaBase: 'COP',
      ajusteNormal: true,
      intervalos: 7,
    }).distribuciones;
    expect(resultado.n).toBe(8);
    expect(resultado.media).toBe(50);
    expect(resultado.varianza).toBeCloseTo(3200 / 7, 5);
    expect(resultado.curva).toBe(true);
    const teoricos = resultado.bins.reduce((total, b) => total + (b.teoricos ?? 0), 0);
    expect(teoricos).toBeGreaterThan(6);
    expect(teoricos).toBeLessThanOrEqual(resultado.n);
    expect(resultado.bins[3].teoricos).toBeGreaterThan(resultado.bins[0].teoricos!);
    expect(resultado.bins.every((b) => (b.teoricos ?? -1) >= 0)).toBe(true);
  });

  it('con muestra pequeña, con sigma cero o sin datos no dibuja curva normal', () => {
    const [pocos] = distribucionHistoricaDeGastos(casosMoneda.slice(0, 7), {
      monedaBase: 'COP',
      ajusteNormal: true,
    }).distribuciones;
    const [constantes] = distribucionHistoricaDeGastos(
      Array.from({ length: 8 }, () => gasto(10)),
      {
        monedaBase: 'COP',
        ajusteNormal: true,
      },
    ).distribuciones;
    expect(pocos).toMatchObject({ curva: false, motivo: 'minimum' });
    expect(constantes).toMatchObject({ curva: false, motivo: 'constant', sigma: 0 });
    expect(constantes.bins).toEqual([{ desde: 10, hasta: 11, observados: 8, teoricos: null }]);
    expect(distribucionHistoricaDeGastos([], { monedaBase: 'COP', ajusteNormal: true })).toEqual({
      distribuciones: [],
      omitidos: 0,
    });
  });

  it('ECharts dibuja histograma y ajuste en dos paneles en tarjeta ancha y compacta', () => {
    use([
      BarChart,
      LineChart,
      GridComponent,
      AriaComponent,
      TitleComponent,
      TooltipComponent,
      ToolboxComponent,
      SVGRenderer,
    ]);
    const usd = casosMoneda.map((m) => ({ ...m, originalCurrency: 'USD', originalAmount: Math.abs(m.amount) / 4 }));
    const opcion = construir([...casosMoneda, ...usd]);
    for (const width of [900, 520]) {
      const grafica = init(null, undefined, { renderer: 'svg', ssr: true, width, height: 360 });
      try {
        const { tablaAlternativa, ...echarts } = opcion;
        expect(tablaAlternativa?.filas.length).toBeGreaterThan(2);
        grafica.setOption({ ...echarts, animation: false });
        const svg = grafica.renderToSVGString();
        expect(svg).toContain('<svg');
        expect(svg).toContain('stroke-dasharray');
        expect(svg).toContain('d="M');
      } finally {
        grafica.dispose();
      }
    }
  });

  it('el motor elige histograma puro por defecto y registra una curva punteada opcional por moneda', () => {
    const otraMoneda = casosMoneda.map((m) => ({
      ...m,
      originalCurrency: 'USD',
      originalAmount: 1 + Math.abs(m.amount) / 4000,
    }));
    expect(definicionDe('historicalDistribution')?.variantes).toEqual(['observed', 'normalFit']);
    const observada = construir([...casosMoneda, ...otraMoneda], 'observed');
    expect(observada.series).toMatchObject([
      { type: 'bar', xAxisIndex: 0, yAxisIndex: 0 },
      { type: 'bar', xAxisIndex: 1, yAxisIndex: 1 },
    ]);
    const ajustada = construir([...casosMoneda, ...otraMoneda]);
    expect(ajustada.series).toMatchObject([
      { type: 'bar', xAxisIndex: 0 },
      { type: 'line', xAxisIndex: 0, lineStyle: { type: 'dashed' } },
      { type: 'bar', xAxisIndex: 1 },
      { type: 'line', xAxisIndex: 1, lineStyle: { type: 'dashed' } },
    ]);
    expect(ajustada.aria).toMatchObject({
      description: expect.stringContaining('charts.historicalDistribution.theory'),
    });
    expect(ajustada.tablaAlternativa?.filas.some((f) => 'nombre' in f && f.nombre.includes('s²'))).toBe(true);
  });
});
