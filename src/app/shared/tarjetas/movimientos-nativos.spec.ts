import { describe, expect, it } from 'vitest';
import { CARD_BUCKET, type ApiMovement } from '@core/api';
import { CashFlow } from '@core/utils/movement-kinds';
import type { Movement } from '@core/state';
import { movimientosNativosDeTarjeta } from './movimientos-nativos';

const pago = { id: 'pago', amount: 124000, originalCurrency: 'COP' } as Movement;
const parte = (currency: string, amount: string) => ({
  bucket: CARD_BUCKET.zeroRatePurchases,
  amount: { currency, amount },
});
const fuente = {
  flow: CashFlow.inflow,
  amount: { original: { currency: 'COP', amount: '124000' } },
  allocation: [parte('COP', '40000'), parte('USD', '20'), parte('USD', '1')],
} as unknown as ApiMovement;

describe('extractos en su moneda original', () => {
  it('conserva importes y desgloses en la moneda que realmente abonan', () => {
    const filas = movimientosNativosDeTarjeta(fuente, pago);
    expect(filas.map((fila) => [fila.originalCurrency, fila.amount, fila.desglose?.length])).toEqual([
      ['COP', 40000, 1],
      ['USD', 21, 2],
    ]);
  });
  it('usa el original de la compra y no su conversión', () => {
    const compra = {
      ...fuente,
      flow: CashFlow.outflow,
      allocation: undefined,
      amount: { ...fuente.amount, original: { currency: 'USD', amount: '60' } },
    };
    expect(movimientosNativosDeTarjeta(compra, { ...pago, amount: -240000 })[0]).toMatchObject({
      amount: -60,
      originalCurrency: 'USD',
    });
  });
  it('excluye relaciones documentales y anulaciones', () => {
    expect(movimientosNativosDeTarjeta({ ...fuente, flow: CashFlow.none }, pago)).toEqual([]);
    expect(movimientosNativosDeTarjeta(fuente, { ...pago, anulado: true })).toEqual([]);
  });
});
