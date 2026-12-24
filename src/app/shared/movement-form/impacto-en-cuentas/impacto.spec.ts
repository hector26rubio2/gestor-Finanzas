import { describe, expect, it } from 'vitest';
import type { Account } from '@core/modelo/view-model';
import { impactoEnCuentas, type ModeloConImpacto } from './impacto';

const cuenta = (id: string, extra: Partial<Account> = {}) =>
  ({ id, name: id, type: 'savings', currency: 'COP', ...extra }) as Account;
const cuentas = [
  cuenta('ahorros'),
  cuenta('corriente'),
  cuenta('visa', { type: 'credit' }),
  cuenta('dolares', { currency: 'USD' }),
  cuenta('doble', { type: 'credit', dualCurrency: true }),
];
const saldos: Record<string, number> = { ahorros: 1000, corriente: 200, visa: -300, dolares: 50, doble: 0 };
const calcular = (modelo: Partial<ModeloConImpacto>) =>
  impactoEnCuentas(
    { kind: 'expense', operationType: 'normal', amount: 100, accountId: 'ahorros', targetId: '', ...modelo },
    (id) => cuentas.find((item) => item.id === id),
    (item) => saldos[item.id] ?? 0,
  ).map(({ cuenta: { id }, cambio, saldo, esDeuda }) => [id, cambio, saldo, esDeuda]);

describe('impacto de un movimiento nuevo en las cuentas', () => {
  it('resta el gasto y suma el ingreso', () => {
    expect(calcular({})).toEqual([['ahorros', -100, 900, false]]);
    expect(calcular({ kind: 'income' })).toEqual([['ahorros', 100, 1100, false]]);
  });

  it('una compra con tarjeta aumenta la deuda', () => {
    expect(calcular({ accountId: 'visa' })).toEqual([['visa', -100, -400, true]]);
  });

  it('la transferencia mueve el mismo importe entre las dos cuentas', () => {
    expect(calcular({ operationType: 'transfer', targetId: 'corriente' })).toEqual([
      ['ahorros', -100, 900, false],
      ['corriente', 100, 300, false],
    ]);
  });

  it('calla cuando no puede calcularlo con certeza', () => {
    expect(calcular({ id: 'm1' })).toEqual([]);
    expect(calcular({ amount: 0 })).toEqual([]);
    expect(calcular({ accountId: '' })).toEqual([]);
    expect(calcular({ accountId: 'doble' })).toEqual([]);
    expect(calcular({ operationType: 'transfer', targetId: 'dolares' })).toEqual([]);
    expect(calcular({ operationType: 'loan' })).toEqual([]);
  });
});
