import { describe, expect, it } from 'vitest';
import type { Movement } from '@core/state';
import { cambiosDeRecurrencias, compararRecurrenciasMesAMes, gastosSegunVinculo } from './gasto-recurrente-del-reporte';

const mov = (parcial: Partial<Movement>): Movement => ({
  id: 'movimiento',
  date: '2026-05-12',
  description: 'Servicios',
  accountId: 'cuenta',
  category: 'Hogar',
  effect: 'expense',
  kind: 'expense',
  amount: -100,
  status: 'confirmed',
  ...parcial,
});

describe('Gasto recurrente comprobado', () => {
  it('usa el ID de recurrencia, no el texto, e ignora transferencias y fechas fuera del corte', () => {
    const Mayo = { start: '2026-05-01', end: '2026-05-18' };
    const resultado = gastosSegunVinculo(
      [
        mov({ date: '2026-05-19', recurrenceId: 'id', amount: -120 }),
        mov({ recurring: true, amount: -19 }),
        mov({ recurrenceId: 'id', amount: -31 }),
        mov({ recurrenceId: 'id', effect: 'neutral', movementSubtype: 'transfer', amount: -40 }),
        mov({ recurrenceId: 'id', amount: 1 }),
      ],
      Mayo,
    );
    expect(resultado).toMatchObject({ recurrente: 30, sinVinculo: 19 });
    expect(cambiosDeRecurrencias(resultado.recurrencias, new Map())).toEqual([
      { id: 'id', nombre: 'Servicios', actual: 30, anterior: 0, diferencia: 30, porcentaje: null },
    ]);
  });

  it('compara mes a mes sin incluir vencimientos del mes final que todavía no llegaron', () => {
    const actual = { start: '2026-04-01', end: '2026-05-15' };
    const anterior = { start: '2026-02-01', end: '2026-03-15' };
    const movimientosDeHoy = [
      mov({ date: '2026-04-11', recurrenceId: 'r1', amount: -200 }),
      mov({ date: '2026-05-10', recurrenceId: 'r1', amount: -150 }),
      mov({ date: '2026-05-16', recurrenceId: 'r1', amount: -900 }),
    ];
    const movimientosDeAntes = [
      mov({ date: '2026-02-03', recurrenceId: 'r1', amount: -100 }),
      mov({ date: '2026-03-04', amount: -100 }),
      mov({ date: '2026-03-21', recurrenceId: 'r1', amount: -500 }),
    ];
    const meses = compararRecurrenciasMesAMes(
      gastosSegunVinculo(movimientosDeHoy, actual),
      gastosSegunVinculo(movimientosDeAntes, anterior),
      actual,
      anterior,
    );
    expect(
      meses.map((mes) => [mes.mesActual, mes.mesAnterior, mes.recurrente.diferencia, mes.sinVinculo.diferencia]),
    ).toEqual([
      ['2026-04', '2026-02', 100, 0],
      ['2026-05', '2026-03', 150, -100],
    ]);
  });
});
