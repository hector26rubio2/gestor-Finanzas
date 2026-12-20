import type { ApiMovement } from '@core/api/ledger.api';
import { CashFlow, MovementKind } from '@core/utils/movement-kinds';
import { describe, expect, it } from 'vitest';
import { actividadPorTarjeta, pagosDePrestamosDelPeriodo } from './actividad-por-tarjeta';

const periodo = { start: '2026-11-01', end: '2026-11-30' };

function asiento(id: string, kind: number, importe: string, parcial: Partial<ApiMovement> = {}): ApiMovement {
  return {
    id,
    kind,
    effect: 0,
    flow: CashFlow.outflow,
    date: periodo.start,
    description: null,
    createdAt: periodo.start + 'T12:00:00Z',
    origin: 0,
    amount: {
      base: { currency: 'COP', amount: importe },
      original: { currency: 'COP', amount: importe },
      rate: '1',
      rateAsOf: periodo.start,
    },
    links: { card: 'a' },
    linkNames: {},
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
    ...parcial,
  } as ApiMovement;
}

describe('Actividad de las tarjetas en el periodo', () => {
  it('computa compras y una sola pata por abono, no cuotas de manejo ni registros duplicados o fuera del periodo', () => {
    const compra = asiento('compra', MovementKind.cardPurchase, '240000');
    expect(
      actividadPorTarjeta(
        [
          compra,
          compra,
          asiento('abono-cuenta', MovementKind.cardPayment, '125000', { links: { account: 'b' } }),
          asiento('abono-tarjeta', MovementKind.cardPayment, '125000', { flow: CashFlow.inflow }),
          asiento('cuota', MovementKind.cardFee, '20000'),
          asiento('otro mes', MovementKind.cardPurchase, '9999', { date: '2026-10-31' }),
        ],
        periodo,
        'COP',
      ).get('a'),
    ).toEqual({ compras: 240000, pagos: 125000 });
  });

  it('netea un reverso dentro de su fecha, conserva el signo de compras de otro mes y no usa la moneda original', () => {
    const movimiento = asiento('compra', MovementKind.cardPurchase, '100');
    const revertida = asiento('reverso', MovementKind.cardPurchase, '40', { reversalOf: 'previa', date: '2026-11-30' });
    expect(
      actividadPorTarjeta(
        [
          movimiento,
          { ...revertida, amount: { ...revertida.amount, original: { currency: 'USD', amount: '1' } } },
          asiento('reverso-abono', MovementKind.cardPayment, '10', {
            reversalOf: 'pago-mes-anterior',
            flow: CashFlow.inflow,
          }),
        ],
        periodo,
        'COP',
      ).get('a'),
    ).toEqual({ compras: 60, pagos: -10 });
  });

  it('no reporta un total parcial para una tarjeta con asientos incompatibles en moneda de reporte', () => {
    const incompatible = asiento('otra-moneda', MovementKind.cardPurchase, '100');
    expect(
      actividadPorTarjeta(
        [
          asiento('compra', MovementKind.cardPurchase, '90'),
          { ...incompatible, amount: { ...incompatible.amount, base: { currency: 'USD', amount: '100' } } },
        ],
        periodo,
        'COP',
      ).get('a'),
    ).toBeNull();
  });

  it('pagos de préstamos considera solo salidas propias; no suma abonos a tarjetas ni cobros a terceros', () => {
    const links = { account: 'b', obligation: 'p' };
    expect(
      pagosDePrestamosDelPeriodo(
        [
          asiento('prestamo', MovementKind.loanRepayment, '170', { links }),
          asiento('reverso', MovementKind.loanRepayment, '20', { links, reversalOf: 'ase-previo' }),
          asiento('abono', MovementKind.cardPayment, '125', { links: { account: 'b' } }),
          asiento('cobro', MovementKind.loanRepayment, '300', { links, flow: CashFlow.inflow }),
        ],
        periodo,
        'COP',
      ),
    ).toBe(150);
  });
});
