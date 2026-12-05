import { describe, expect, it } from 'vitest';
import type { SeleccionDePeriodo } from '@ui/selector-periodo/periodo';
import { filtrarPorFechas, periodoQueCubre, rangoDeFechasDe } from './periodo-de-movimientos';

const seleccion = (
  granularidad: SeleccionDePeriodo['granularidad'],
  desde: string,
  hasta: string,
): SeleccionDePeriodo => ({
  granularidad,
  desde,
  hasta,
});

describe('periodo de movimientos', () => {
  it('mes y año los resuelve el store: no hay rango de fechas', () => {
    expect(rangoDeFechasDe(seleccion('mes', '2026-09-01', '2026-09-30'))).toBeNull();
    expect(rangoDeFechasDe(seleccion('anio', '2026-01-01', '2026-12-31'))).toBeNull();
  });

  it('día, semana y rango filtran por fecha en la fachada', () => {
    expect(rangoDeFechasDe(seleccion('dia', '2026-09-02', '2026-09-02'))).toEqual({
      desde: '2026-09-02',
      hasta: '2026-09-02',
    });
    expect(rangoDeFechasDe(seleccion('semana', '2026-08-31', '2026-09-06'))).toEqual({
      desde: '2026-08-31',
      hasta: '2026-09-06',
    });
    expect(rangoDeFechasDe(seleccion('rango', '2026-01-10', '2026-03-02'))).toEqual({
      desde: '2026-01-10',
      hasta: '2026-03-02',
    });
  });

  it('el periodo que carga el store cubre todo el rango', () => {
    expect(periodoQueCubre({ desde: '2026-09-02', hasta: '2026-09-02' })).toBe('2026-09');
    expect(periodoQueCubre({ desde: '2026-09-01', hasta: '2026-09-20' })).toBe('2026-09');
    expect(periodoQueCubre({ desde: '2026-08-31', hasta: '2026-09-06' })).toBe('2026');
    expect(periodoQueCubre({ desde: '2025-12-29', hasta: '2026-01-04' })).toBe('all');
  });

  it('filtra filas por fecha incluyendo los extremos', () => {
    const filas = ['2026-08-31', '2026-09-01', '2026-09-06', '2026-09-07'].map((date) => ({ raw: { date } }));
    expect(filtrarPorFechas(filas, { desde: '2026-09-01', hasta: '2026-09-06' }).map((fila) => fila.raw.date)).toEqual([
      '2026-09-01',
      '2026-09-06',
    ]);
    expect(filtrarPorFechas(filas, null)).toHaveLength(4);
  });
});
