import { describe, expect, it } from 'vitest';
import type { ChartOption } from '@ui/chart';
import { adaptarVisualATableta } from './visual-tableta';

type Objeto = Record<string, unknown>;
const ajuste = { compactar: (valor: number) => `${valor}` };
const serie = (opcion: ChartOption, indice = 0) => (opcion as unknown as { series: Objeto[] }).series[indice];

describe('adaptarVisualATableta', () => {
  it('la matriz de calor pone texto claro sobre las celdas oscuras y el del tema sobre las claras', () => {
    const matriz = {
      visualMap: { max: 100 },
      series: [
        {
          type: 'heatmap',
          label: { show: true, color: '#111', formatter: (p: { value: number[] }) => `${p.value[2]}` },
        },
      ],
    } as unknown as ChartOption;
    const formatter = (serie(adaptarVisualATableta(matriz, 'matrix', ajuste))['label'] as Objeto)['formatter'] as (
      p: unknown,
    ) => string;
    expect(formatter({ value: [0, 0, 90] })).toBe('{oscura|90}');
    expect(formatter({ value: [0, 0, 10] })).toBe('{clara|10}');
    expect(formatter({ value: [0, 0, 0] })).toBe('{clara|0}');
  });

  it('en tema oscuro el texto de las celdas intensas es oscuro', () => {
    const matriz = {
      visualMap: { max: 100 },
      series: [{ type: 'heatmap', label: { show: true, color: '#eeeeee', formatter: () => 'x' } }],
    } as unknown as ChartOption;
    const rich = (
      serie(adaptarVisualATableta(matriz, 'matrix', ajuste))['label'] as { rich: Record<string, { color: string }> }
    ).rich;
    expect(rich['oscura'].color).toBe('#111');
  });

  it('el sol recorta las etiquetas con puntos suspensivos y deja espacio para las de fuera', () => {
    const sol = {
      series: [{ type: 'sunburst', radius: ['12%', '92%'], label: {}, levels: [{}, { label: {} }, { label: {} }] }],
    } as unknown as ChartOption;
    const adaptada = serie(adaptarVisualATableta(sol, 'sunburst', ajuste));
    expect(adaptada['radius']).toEqual(['10%', '62%']);
    const niveles = adaptada['levels'] as Objeto[];
    expect((niveles[2]['label'] as Objeto)['overflow']).toBe('truncate');
    expect(niveles[2]['r']).toBe('62%');
  });

  it('la torta lleva la leyenda arriba', () => {
    const torta = { legend: { orient: 'vertical' }, series: [{ type: 'pie' }] } as unknown as ChartOption;
    const leyenda = (adaptarVisualATableta(torta, 'pie', ajuste) as unknown as { legend: Objeto }).legend;
    expect(leyenda['top']).toBe(0);
    expect(leyenda['orient']).toBe('horizontal');
  });
});
