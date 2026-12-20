import type { ChartPalette } from '@ui/chart';
import { describe, expect, it } from 'vitest';
import { barrasGemelas } from './barras-gemelas';

const palette: ChartPalette = {
  accent: '#321',
  danger: '#543',
  warn: '#986',
  success: '#456',
  text: '#234',
  muted: '#567',
  line: '#678',
  surface: '#fff',
  categorical: [],
};

describe('Barras gemelas del Explorador', () => {
  it('cada grupo tiene dos barras sin apilar, y conserva signo, cero y dato faltante', () => {
    const grafica = barrasGemelas(
      [
        { etiqueta: 'Mercado · Caja', actual: -30, anterior: 100 },
        { etiqueta: 'Viaje · Tarjeta', actual: 12, anterior: null },
        { etiqueta: 'Vivienda · Cuenta', actual: 0, anterior: 10 },
      ],
      palette,
      ['Actual', 'Comparado'],
      String,
      String,
    );
    expect(grafica.yAxis).toMatchObject({
      type: 'category',
      data: ['Mercado · Caja', 'Viaje · Tarjeta', 'Vivienda · Cuenta'],
    });
    expect(grafica.series).toMatchObject([
      { name: 'Actual', type: 'bar', data: [-30, 12, 0] },
      { name: 'Comparado', type: 'bar', data: [100, '-', 10] },
    ]);
    expect(JSON.stringify(grafica.series)).not.toContain('stack');
  });
});
