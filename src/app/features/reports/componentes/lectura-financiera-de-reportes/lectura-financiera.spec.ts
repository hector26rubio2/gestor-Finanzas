import type { ApiBudget, ApiMovement } from '@core/api';
import { CashFlow, EconomicEffect, MovementKind } from '@core/utils/movement-kinds';
import { describe, expect, it } from 'vitest';
import { conciliarGastoPresupuestal, separarFlujosDelPeriodo } from './lectura-financiera';

function movimiento(
  id: string,
  kind: number,
  flow: number,
  amount: number,
  cambios: Omit<Partial<ApiMovement>, 'amount'> = {},
  currency = 'COP',
): ApiMovement {
  return {
    id,
    kind,
    flow,
    date: '2026-12-01',
    effect: EconomicEffect.neutral,
    amount: { base: { amount: String(amount), currency } } as ApiMovement['amount'],
    links: { account: 'ahorros' },
    linkNames: {},
    origin: 0,
    description: null,
    createdAt: '',
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
    ...cambios,
  };
}

function presupuesto(gasto: number, categoria = 'p1'): ApiBudget {
  const dinero = (amount: number) => ({ currency: 'COP', amount: String(amount) });
  return {
    id: 'b1',
    category: { name: 'Mercado', id: categoria },
    monthlyLimit: dinero(250),
    updatedAt: '',
    usage: { usage: dinero(gasto), usagePercent: '20', status: 'ok' },
  };
}

describe('Lectura financiera de Reportes', () => {
  const K = MovementKind;
  const F = CashFlow;
  const E = EconomicEffect;

  it('reconcilia caja sin duplicar un abono a tarjeta ni contar compras a crédito o transferencias internas', () => {
    expect(
      separarFlujosDelPeriodo(
        [
          movimiento('i', K.income, F.inflow, 1_000_000, { effect: E.income }),
          movimiento('e', K.expense, F.outflow, 200_000, { effect: E.expense }),
          movimiento('p', K.cardPurchase, F.outflow, 100_000, { effect: E.expense, links: { card: 'visa' } }),
          movimiento('t1', K.transferOut, F.outflow, 120_000),
          movimiento('t2', K.transferIn, F.inflow, 120_000, { links: { account: 'corriente' } }),
          movimiento('inicio', K.openingBalance, F.inflow, 70_000),
          movimiento('a', K.investmentContribution, F.outflow, 90_000, {
            links: { account: 'ahorros', position: 'cdt' },
          }),
          movimiento('p1', K.cardPayment, F.outflow, 60_000),
          movimiento('p2', K.cardPayment, F.inflow, 60_000, { links: { card: 'visa' } }),
          movimiento('compra', K.investmentBuy, F.none, 50_000, { links: { position: 'cdt' } }),
        ],
        'COP',
      ),
    ).toEqual({
      entradas: 1_000_000,
      salidas: 350_000,
      neto: 650_000,
      pagos: 60_000,
      desembolsos: 0,
      aportes: 90_000,
      retiros: 0,
    });
  });

  it('respeta las direcciones de préstamos y usa importes netos de reversos en el periodo', () => {
    expect(
      separarFlujosDelPeriodo(
        [
          movimiento('ds', K.loanDisbursement, F.inflow, 140),
          movimiento('dp', K.loanDisbursement, F.outflow, 100),
          movimiento('ps', K.loanRepayment, F.outflow, 125),
          movimiento('rev', K.loanRepayment, F.outflow, 25, { reversalOf: 'ps' }),
          movimiento('pr', K.loanRepayment, F.inflow, 150),
          movimiento('ret', K.investmentWithdrawal, F.inflow, 90, { links: { account: 'ahorros', position: 'cdt' } }),
          movimiento('dv', K.investmentDividend, F.inflow, 15, { links: { account: 'ahorros', position: 'cdt' } }),
        ],
        'COP',
      ),
    ).toEqual({ entradas: 395, salidas: 200, neto: 195, pagos: 100, desembolsos: 140, aportes: 0, retiros: 90 });
  });

  it('no mezcla monedas base ni redondea sumas decimales por coma flotante', () => {
    expect(separarFlujosDelPeriodo([movimiento('i', K.income, F.inflow, 1, {}, 'USD')], 'COP')).toBeNull();
    expect(
      separarFlujosDelPeriodo(
        [movimiento('i', K.income, F.inflow, 0.3, {}, 'USD'), movimiento('e', K.expense, F.outflow, 0.2, {}, 'USD')],
        'USD',
      )?.neto,
    ).toBe(0.1);
  });

  it('abre sólo los gastos de este mes y el ID de categoría elegido, incluso si hay nombres repetidos', () => {
    const referencias = {
      effect: E.expense,
      links: { category: 'p1' },
      linkNames: { category: { id: 'p1', name: 'Mercado' } },
    };
    const gastos = [
      movimiento('uno', K.cardPurchase, F.outflow, 170, referencias),
      movimiento('reverso', K.cardPurchase, F.outflow, 70, { ...referencias, date: '2027-01-02', reversalOf: 'uno' }),
      movimiento('otra', K.expense, F.outflow, 18, {
        ...referencias,
        links: { category: 'p2' },
        linkNames: { category: { id: 'p2', name: 'Mercado' } },
      }),
      movimiento('anterior', K.expense, F.outflow, 13, { ...referencias, date: '2026-11-30' }),
      movimiento('abono', K.cardPayment, F.outflow, 200, { ...referencias, effect: E.neutral }),
    ];
    expect(conciliarGastoPresupuestal(presupuesto(100), '2026-12', gastos)?.map((f) => [f.id, f.importe])).toEqual([
      ['reverso', -70],
      ['uno', 170],
    ]);
    expect(conciliarGastoPresupuestal(presupuesto(18, 'p2'), '2026-12', gastos)?.map((f) => f.id)).toEqual(['otra']);
    expect(conciliarGastoPresupuestal(presupuesto(100), '2026-11', gastos)).toBeNull();
  });

  it('concilia una compra compartida por la parte propia', () => {
    const compra = movimiento('uno', MovementKind.cardPurchase, 1, 2000, {
      effect: EconomicEffect.expense,
      links: { card: 'visa', category: 'p1' },
      othersShare: { amount: '1200', currency: 'COP' },
    });
    expect(conciliarGastoPresupuestal(presupuesto(800), '2026-12', [compra])?.map((f) => f.importe)).toEqual([800]);
  });

  it('no presenta una conciliación falsa si faltan filas y distingue un presupuesto sin gastos', () => {
    expect(conciliarGastoPresupuestal(presupuesto(93), '2026-12', [])).toBeNull();
    expect(conciliarGastoPresupuestal(presupuesto(0), '2026-12', [])).toEqual([]);
  });
});
