import { describe, expect, it } from 'vitest';
import type { ChartPalette } from '@ui/chart';
import { medidorDeUtilizacion } from './medidor-de-utilizacion';

const paleta = {
  success: '#0a0',
  warn: '#fa0',
  danger: '#a00',
  line: '#ccc',
  muted: '#666',
  text: '#111',
} as ChartPalette;

type Serie = { title: { offsetCenter: [number, string] }; detail: { offsetCenter: [number, string] }; data: unknown[] };

describe('medidor de utilización de cupo', () => {
  it('pone la etiqueta debajo del número y lejos del arco', () => {
    const serie = (medidorDeUtilizacion(paleta, 42, 'Utilización de cupo', 30).series as Serie[])[0];
    expect(parseFloat(serie.title.offsetCenter[1])).toBeGreaterThanOrEqual(60);
    expect(serie.detail.offsetCenter[1]).toBe('-4%');
    expect(serie.data).toEqual([{ value: 42, name: 'Utilización de cupo' }]);
  });
});
