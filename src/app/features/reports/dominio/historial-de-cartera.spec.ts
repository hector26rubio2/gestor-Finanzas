import { describe, expect, it } from 'vitest';
import type { ApiObligation } from '@core/api/obligations.api';
import { historialDeCartera } from './historial-de-cartera';

type Entrada = NonNullable<ApiObligation['entries']>[number];
const entrada = (id: string, type: number, date: string, amount: string, extra: Partial<Entrada> = {}): Entrada => ({
  id,
  type,
  date,
  principalDelta: { amount, currency: 'COP' },
  ...extra,
});
const deuda = (entries: readonly Entrada[] | undefined, extra: Partial<ApiObligation> = {}): ApiObligation => ({
  id: 'd1',
  counterparty: { id: 'p1', name: 'Luna' },
  direction: 1,
  currency: 'COP',
  openedOn: '2026-08-01',
  dueOn: null,
  description: null,
  status: 1,
  totalOutstanding: { amount: '9999', currency: 'COP' },
  entries,
  interestPolicies: [],
  ...extra,
});

describe('historial de cartera por persona', () => {
  it('usa capital real al cierre; un reverso posterior no reescribe el mes anterior', () => {
    const filas = [
      entrada('a', 1, '2026-08-01', '1000'),
      entrada('p', 4, '2026-09-04', '-100', { reversedBy: 'r' }),
      entrada('q', 4, '2026-09-14', '-50'),
      entrada('r', 6, '2026-10-01', '100', { reversalOf: 'p' }),
      entrada('s', 4, '2026-10-04', '-50'),
    ];
    const [persona] = historialDeCartera([deuda(filas)], '2026-09-01', '2026-10-22')!;
    expect(persona.cierres).toEqual([
      { mes: '2026-09', fecha: '2026-09-30', saldo: 850, abonado: 150, reversado: 0 },
      { mes: '2026-10', fecha: '2026-10-22', saldo: 900, abonado: 50, reversado: 100 },
    ]);
    expect(persona.pagos).toBe(2);
    expect(persona.diasEntrePagos).toBe(20);
    expect(historialDeCartera([deuda(filas)], '2026-09-01', '2026-09-30')![0].diasEntrePagos).toBe(10);
  });

  it('separa monedas y homónimos, y declara historial faltante sin usar el saldo actual', () => {
    const filas = historialDeCartera(
      [
        deuda([entrada('c', 1, '2026-08-01', '7', { principalDelta: { amount: '7', currency: 'USD' } })], {
          currency: 'USD',
        }),
        deuda(undefined),
        deuda([entrada('d', 1, '2026-08-01', '90')], { id: 'd2', counterparty: { id: 'p2', name: 'Luna' } }),
        deuda([entrada('a', 1, '2026-08-01', '777')], { direction: 2 }),
      ],
      '2026-08-01',
      '2026-08-31',
    )!;
    expect(filas.map(({ moneda, cierres, sinHistorial }) => [moneda, cierres[0].saldo, sinHistorial])).toEqual([
      ['COP', 90, 0],
      ['COP', 0, 1],
      ['USD', 7, 0],
    ]);
  });
});
