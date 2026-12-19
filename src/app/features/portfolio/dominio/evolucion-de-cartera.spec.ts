import { describe, expect, it } from 'vitest';
import { evolucionDeCartera, fechasDeCorte } from './evolucion-de-cartera';

const money = (amount: string, currency = 'COP') => ({ amount, currency });
const op = (date: string, type: number, amount: string, reversedBy?: string) => ({
  date,
  type,
  amount: money(amount),
  movement: null,
  quantity: null,
  unitPrice: null,
  reversedBy,
});
const val = (date: string, amount: string, voided = false) => ({
  date,
  value: money(amount),
  id: date,
  source: 3,
  reference: null,
  voided,
});

describe('Evolución de la cartera', () => {
  it('usa cortes mensuales más la fecha actual y respeta el cambio de año', () => {
    const fechas = fechasDeCorte('2026-12-17');
    expect(fechas).toHaveLength(12);
    expect(fechas.at(-2)).toBe('2026-11-30');
    expect(fechas.at(-1)).toBe('2026-12-17');
    expect(fechasDeCorte('2026-01-05').at(-2)).toBe('2025-12-31');
  });

  it('separa aportes netos de valorizaciones y no rellena importes faltantes', () => {
    expect(
      evolucionDeCartera(
        [
          {
            operaciones: [
              op('2026-09-01', 1, '100'),
              op('2026-10-10', 2, '20'),
              op('2026-10-11', 1, '99', 'reverso'),
              op('2026-10-12', 5, '5'),
            ],
            valorizaciones: [val('2026-10-20', '110'), val('2026-11-12', '999', true), val('2026-12-17', '120')],
          },
          {
            operaciones: [op('2026-11-05', 1, '40')],
            valorizaciones: [val('2026-12-13', '45')],
          },
        ],
        '2026-12-17',
        'COP',
      ),
    ).toEqual([
      { fecha: '2026-09-30', aportes: 100, valor: null },
      { fecha: '2026-10-31', aportes: 80, valor: 110 },
      { fecha: '2026-11-30', aportes: 120, valor: null },
      { fecha: '2026-12-17', aportes: 120, valor: 165 },
    ]);
  });

  it('mantiene una valorización cero y no mezcla otras monedas', () => {
    expect(
      evolucionDeCartera(
        [
          {
            operaciones: [{ ...op('2026-12-01', 1, '70'), amount: money('70', 'USD') }],
            valorizaciones: [val('2026-12-03', '0')],
          },
        ],
        '2026-12-17',
        'COP',
      ),
    ).toEqual([{ fecha: '2026-12-17', aportes: 0, valor: 0 }]);
  });
});
