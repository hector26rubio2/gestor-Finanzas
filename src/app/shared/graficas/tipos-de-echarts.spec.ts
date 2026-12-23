import { describe, expect, it } from 'vitest';
import type { Movement } from '@core/state';
import { type ChartPalette, type TablaAlternativa, MAPA_DE_ZONAS, ZONAS_DEL_MAPA } from '@ui/chart';
import { VISUALES, definicionDe } from './catalogo';
import type { ContextoDeDatos } from './datos';
import type { ConfiguracionVisual, TipoVisual } from './modelo';
import { construirVisual } from './visual';

const TIPOS_DE_ECHARTS = [
  'bar',
  'boxplot',
  'candlestick',
  'chord',
  'custom',
  'effectScatter',
  'funnel',
  'gauge',
  'graph',
  'heatmap',
  'line',
  'lines',
  'map',
  'parallel',
  'pictorialBar',
  'pie',
  'radar',
  'sankey',
  'scatter',
  'sunburst',
  'themeRiver',
  'tree',
  'treemap',
];

const palette: ChartPalette = {
  accent: '#00f',
  danger: '#f00',
  warn: '#fa0',
  success: '#0a0',
  text: '#000',
  muted: '#888',
  line: '#ccc',
  surface: '#fff',
  categorical: ['#111', '#222'],
};

const ctx: ContextoDeDatos = {
  locale: 'es-CO',
  granularidad: 'day',
  t: (clave) => clave,
  nombreDeCuenta: (id) => id,
  tipoDeCuenta: (id) => id,
  tipoDeMovimiento: (movimiento) => movimiento.kind,
};

const gasto = (id: string, accountId: string, category: string, amount: number): Movement =>
  ({
    id,
    date: '2026-08-01',
    description: id,
    accountId,
    category,
    kind: 'expense',
    effect: 'expense',
    amount: -amount,
    status: 'confirmed',
  }) as Movement;

const MOVIMIENTOS = [
  gasto('a', 'Efectivo', 'Ocio', 20),
  gasto('b', 'Banco', 'Mercado', 80),
  gasto('c', 'Banco', 'Mercado', 15),
];

type Serie = Record<string, unknown> & { type: string; data: Record<string, unknown>[] };

function construir(config: ConfiguracionVisual, movs: readonly Movement[] = MOVIMIENTOS) {
  const opcion = construirVisual({
    config,
    movs,
    entorno: { palette, ctx, dinero: (valor) => `$${valor}`, titulo: 'Propia' },
  }) as unknown as Record<string, unknown> & { tablaAlternativa?: TablaAlternativa };
  const series = [opcion['series']].flat().filter(Boolean) as Serie[];
  return { opcion, series, tabla: opcion.tablaAlternativa };
}

const configDe = (tipo: TipoVisual, variant?: string): ConfiguracionVisual => ({
  tipo,
  ...definicionDe(tipo)!.sugerida,
  ...(variant ? { variant } : {}),
});

describe('rotulo de dona personalizada', () => {
  it('muestra cantidad de movimientos cuando la medida es conteo, no gasto total', () => {
    const [serie] = construir({ tipo: 'pie', variant: 'donut', measure: 'count', dimension: 'category' }).series;
    const label = serie['label'] as { formatter: () => string };
    expect(label.formatter()).toContain('dashboard.measure.count');
    expect(label.formatter()).not.toContain('dashboard.widget.donut.totalLabel');
  });
});

describe('los 23 tipos de serie de ECharts', () => {
  it('el catálogo, más el medidor fijo, cubre todos', () => {
    const producidos = new Set<string>(['gauge']);
    for (const visual of VISUALES)
      for (const variante of [undefined, ...visual.variantes])
        for (const serie of construir(configDe(visual.tipo, variante)).series) producidos.add(serie.type);

    expect([...producidos].sort()).toEqual(TIPOS_DE_ECHARTS);
  });
});

describe('gráfica personalizada (custom)', () => {
  const config: ConfiguracionVisual = { tipo: 'custom', dimension: 'category', measure: 'expense' };

  it('dibuja cada valor con un renderItem propio de la aplicación', () => {
    const [serie] = construir(config).series;

    expect(serie.type).toBe('custom');
    expect(typeof serie['renderItem']).toBe('function');
    expect(serie.data).toEqual([
      { name: 'Mercado', value: [0, 95] },
      { name: 'Ocio', value: [1, 20] },
    ]);
  });

  it('en horizontal intercambia los ejes', () => {
    const { opcion, series } = construir({ ...config, variant: 'horizontal' });

    expect(series[0].data[0]).toEqual({ name: 'Mercado', value: [95, 0] });
    expect(opcion['yAxis']).toMatchObject({ type: 'category' });
  });

  it('el renderItem traza un tallo desde la base y un punto en el valor', () => {
    const [serie] = construir(config).series;
    const renderItem = serie['renderItem'] as (params: unknown, api: unknown) => { children: unknown[] };
    const dibujo = renderItem(
      {},
      {
        value: (eje: number) => [0, 95][eje],
        coord: ([x, y]: number[]) => [x * 10, 100 - y],
        visual: () => '#123',
        size: () => [40, 0],
      },
    );

    expect(dibujo.children).toMatchObject([
      { type: 'line', shape: { x1: 0, y1: 100, x2: 0, y2: 5 } },
      { type: 'circle', shape: { cx: 0, cy: 5 } },
    ]);
  });

  it('ofrece la tabla de valores', () => {
    const tabla = construir(config).tabla!;

    expect(tabla).toMatchObject({
      concepto: 'dashboard.dimension.category',
      filas: [
        { nombre: 'Mercado', valor: 95 },
        { nombre: 'Ocio', valor: 20 },
      ],
    });
    expect(tabla.formato(95)).toBe('$95');
  });
});

describe('líneas de flujo (lines)', () => {
  const config: ConfiguracionVisual = { tipo: 'lines', dimension: 'account', dimension2: 'category' };

  it('une cada origen con su destino sobre un plano propio', () => {
    const { series } = construir(config);
    const lineas = series.find((s) => s.type === 'lines')!;
    const nodos = series.find((s) => s.type === 'scatter')!;

    expect(lineas['coordinateSystem']).toBe('cartesian2d');
    expect(lineas.data).toHaveLength(2);
    expect(nodos.data.map((n) => n['name'])).toEqual(['o|Banco', 'o|Efectivo', 'd|Mercado', 'd|Ocio']);
    expect(lineas.data[0]['coords']).toEqual([nodos.data[0]['value'], nodos.data[2]['value']]);
  });

  it('las barras por defecto son de color sólido; el degradado solo si se elige', () => {
    const relleno = (variant?: string) =>
      (
        construir({ tipo: 'bar', dimension: 'category', measure: 'expense', ...(variant ? { variant } : {}) })
          .series[0]['itemStyle'] as { color: unknown }
      ).color;
    expect(relleno()).toBe(palette.accent);
    expect(typeof relleno('gradient')).toBe('object');
  });

  it('los enlaces del sankey toman el color de su origen, sin degradado', () => {
    const { series } = construir({ tipo: 'sankey', dimension: 'account', dimension2: 'category', measure: 'expense' });
    expect((series[0]['lineStyle'] as { color: string }).color).toBe('source');
  });

  it('la variante recta quita la curva', () => {
    const curva = (variant: string) =>
      (construir({ ...config, variant }).series[0]['lineStyle'] as { curveness: number }).curveness;

    expect(curva('straight')).toBe(0);
    expect(curva('curved')).toBeGreaterThan(0);
  });

  it('ofrece la tabla de enlaces', () => {
    expect(construir(config).tabla!.filas).toEqual([
      { origen: 'Banco', destino: 'Mercado', valor: 95 },
      { origen: 'Efectivo', destino: 'Ocio', valor: 20 },
    ]);
  });
});

describe('mapa de zonas (map)', () => {
  const config: ConfiguracionVisual = { tipo: 'map', dimension: 'category', measure: 'expense' };

  it('reparte los valores de mayor a menor en las zonas del mapa propio', () => {
    const [serie] = construir(config).series;

    expect(serie).toMatchObject({ type: 'map', map: MAPA_DE_ZONAS });
    expect(serie.data).toEqual([
      { name: ZONAS_DEL_MAPA[0], id: 'Mercado', value: 95 },
      { name: ZONAS_DEL_MAPA[1], id: 'Ocio', value: 20 },
    ]);
  });

  it('no pide más zonas de las que tiene el mapa', () => {
    const muchos = Array.from({ length: 30 }, (_, i) => gasto(`m${i}`, 'Banco', `C${i}`, i + 1));

    expect(construir({ ...config, limit: 60 }, muchos).series[0].data).toHaveLength(ZONAS_DEL_MAPA.length);
  });

  it('la zona se rotula con el nombre del dato y las vacías quedan sin rótulo', () => {
    const [serie] = construir(config).series;
    const rotulo = (serie['label'] as { formatter: (p: unknown) => string }).formatter;

    expect(rotulo({ name: ZONAS_DEL_MAPA[0], data: serie.data[0] })).toBe('Mercado');
    expect(rotulo({ name: ZONAS_DEL_MAPA[5] })).toBe('');
  });

  it('ofrece la tabla de valores', () => {
    expect(construir(config).tabla!.filas).toEqual([
      { nombre: 'Mercado', valor: 95 },
      { nombre: 'Ocio', valor: 20 },
    ]);
  });
});
