import { describe, expect, it } from 'vitest';
import { periodoDeReporte } from './periodo-de-reporte';
import { rangoDeComparacion } from './comparacion-de-periodos';

describe('periodo histórico del Resumen', () => {
  it('cierra febrero bisiesto y compara contra enero completo', () => {
    const corte = periodoDeReporte('2026-12-19', '2024-02', 1);
    expect(corte.rango).toEqual({ start: '2024-02-01', end: '2024-02-29' });
    expect(rangoDeComparacion(corte.rango, 1, 'anterior', corte.historico)).toEqual({
      start: '2024-01-01',
      end: '2024-01-31',
    });
  });
  it('arma doce meses al corte elegido y no acepta fechas futuras o inválidas', () => {
    expect(periodoDeReporte('2026-12-19', '2024-01', 12).rango).toEqual({
      start: '2023-02-01',
      end: '2024-01-31',
    });
    for (const valor of ['2027-01', '2026-32', 'actual']) {
      expect(periodoDeReporte('2026-12-19', valor, 1).rango.end).toBe('2026-12-19');
    }
  });
});
