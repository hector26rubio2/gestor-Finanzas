import { describe, expect, it } from 'vitest';
import type { ChartPalette } from '@ui/chart';
import { ejeCategoria, ejesDeIntervalo, ejeValor, hayValoresNoNulos, leyenda } from './estilo';

const palette: ChartPalette = {
  accent: '#00f',
  danger: '#f00',
  warn: '#fa0',
  success: '#0a0',
  text: '#111',
  muted: '#777',
  line: '#ccc',
  surface: '#fff',
  categorical: ['#111'],
};

describe('estilo de gráficas', () => {
  it('la leyenda recorta nombres largos y muestra tooltip', () => {
    const l = leyenda(palette) as unknown as {
      type: string;
      tooltip: { show: boolean };
      formatter: (n: string) => string;
    };
    expect(l.type).toBe('scroll');
    expect(l.tooltip.show).toBe(true);
    expect(l.formatter('Ahorro principalVisa Bancolombia').endsWith('…')).toBe(true);
  });

  it('el eje de categorías recorta etiquetas largas', () => {
    const eje = ejeCategoria(palette, ['a']) as unknown as { axisLabel: { overflow: string; width: number } };
    expect(eje.axisLabel.overflow).toBe('truncate');
    expect(eje.axisLabel.width).toBeGreaterThan(0);
  });

  it('hayValoresNoNulos es falso si todo es cero o no hay valores', () => {
    expect(hayValoresNoNulos([])).toBe(false);
    expect(hayValoresNoNulos([0, 0, 0])).toBe(false);
    expect(hayValoresNoNulos([0, 0, 12])).toBe(true);
    expect(hayValoresNoNulos([0, -3])).toBe(true);
  });

  it('el eje de valores no genera marcas fraccionarias', () => {
    const eje = ejeValor(palette) as unknown as { minInterval: number };
    expect(eje.minInterval).toBe(1);
  });

  it('los ejes de intervalo usan el formato recibido y piden unas 4 marcas en móvil', () => {
    const ejes = ejesDeIntervalo(palette, ['a', 'b'], false, (v) => `COP ${v}`) as unknown as {
      yAxis: { axisLabel: { formatter: (v: number) => string } };
      media: { query: { maxWidth: number }; option: { yAxis: { splitNumber: number } } }[];
    };
    expect(ejes.yAxis.axisLabel.formatter(2)).toBe('COP 2');
    expect(ejes.media[0].query.maxWidth).toBeLessThan(600);
    expect(ejes.media[0].option.yAxis.splitNumber).toBe(4);
  });
});
