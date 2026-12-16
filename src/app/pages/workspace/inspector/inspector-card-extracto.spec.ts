import { Component, signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import type { ApiMovement } from '@core/api/api-client';
import { CARD_BUCKET } from '@core/api';
import { P } from '@core/modelo/permissions';
import type { Account } from '@core/state';
import { todayIso } from '@core/utils/dates';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { InspectorCard } from './inspector-card';

const tarjeta = (sobre: Partial<Account> = {}): Account => ({
  id: 't1',
  name: 'Visa',
  type: 'credit',
  currency: 'COP',
  openingBalance: 0,
  limit: 5_000_000,
  annualRate: 24,
  monthlyFee: 10_000,
  ...sobre,
});

@Component({ selector: 'prueba-inspector-card', template: '' })
class Anfitrion {
  readonly cuenta = signal<Account | undefined>(undefined);
  readonly inspector = new InspectorCard(() => this.cuenta());
}

const compra = (id: string, monto: number, extra: Partial<ApiMovement> = {}): ApiMovement => {
  const importe = { amount: String(monto), currency: 'COP' };
  return {
    id,
    date: todayIso(),
    kind: 20,
    effect: 2,
    flow: 2,
    amount: { original: importe, base: importe, rate: '1', rateAsOf: todayIso() },
    links: { card: 't1' },
    linkNames: {},
    origin: 0,
    description: id,
    createdAt: '2026-10-05T12:00:00Z',
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
    ...extra,
  };
};

async function montar(movimientos: ApiMovement[], cuenta: Account = tarjeta()) {
  const transport = new TransportFalso().responder(/^POST \/api\/v1\/movements\/search/, {
    body: { items: movimientos, hasNext: false },
  });
  const montado = pruebaRender(Anfitrion, {
    transport,
    session: sesionDe().conCapacidad(P.cuentas.ver, P.movimientos.ver),
    data: datosDe({ accounts: [cuenta] }),
  });
  montado.component.cuenta.set(cuenta);
  for (let i = 0; i < 3; i++) {
    montado.cambios();
    await montado.estable();
  }
  return montado.component.inspector;
}

describe('extracto estimado de una tarjeta', () => {
  it.each([0, 22500, 45000])('no descuenta %i por cobrar de la deuda del emisor', async (porCobrar) => {
    const movimientos = [compra('compra', 242000)];
    if (porCobrar > 0) movimientos.push(compra('reparto', porCobrar, { flow: 0, effect: 1 }));
    const inspector = await montar(movimientos);
    expect(inspector.movimientosDeTarjeta().map((m) => m.id)).toEqual(['compra']);
    for (const [pago, deuda, aFavor] of [
      [20000, 222000, 0],
      [219500, 22500, 0],
      [242000, 0, 0],
      [250000, 0, 8000],
    ]) {
      inspector.cardPaymentAmount.set(pago);
      expect(inspector.cardDebt() - inspector.appliedPayment()).toBe(deuda);
      expect(inspector.sinDistribuir()).toBe(0);
      expect(inspector.saldoAFavor()).toBe(aFavor);
    }
  });
  it.each([
    [242000, 0],
    [250000, 8000],
  ])('aplica %i contra la deuda bruta del emisor', async (pago, favor) => {
    const inspector = await montar([compra('compartida', 219500)]);
    const deuda = { amount: '242000', currency: 'COP' };
    inspector.estadoDeTarjeta.set({
      debt: deuda,
      availableCredit: deuda,
      minimumPayment: deuda,
      currentPeriod: {
        range: { start: '2026-12-01', end: '2026-12-15' },
        statementDate: '2026-12-15',
        dueDate: '2026-12-30',
      },
    });
    inspector.cardPaymentAmount.set(pago);
    expect(inspector.appliedPayment()).toBe(242000);
    expect(inspector.saldoAFavor()).toBe(favor);
    expect(inspector.sinDistribuir()).toBe(22500);
  });
  it('el corte del día 15 excluye la compra del 16 y su interés', async () => {
    const inspector = await montar([
      compra('antes', 100000, { date: '2026-12-15' }),
      compra('después', 50000, { date: '2026-12-16', installments: 2 }),
    ]);
    const deuda = { amount: '150000', currency: 'COP' };
    inspector.estadoDeTarjeta.set({
      debt: deuda,
      availableCredit: deuda,
      minimumPayment: deuda,
      currentPeriod: {
        range: { start: '2026-11-16', end: '2026-12-15' },
        statementDate: '2026-12-15',
        dueDate: '2026-12-30',
      },
    });
    expect(inspector.nextInstallments()).toBe(100000);
    expect(inspector.cardEstimatedInterest()).toBe(0);
  });
  it('convierte el 24 % efectivo anual a interés efectivo mensual', async () => {
    const inspector = await montar([
      compra('compra', 600_000, { installments: 6, cardBucket: CARD_BUCKET.deferredInstallmentPurchases }),
    ]);

    expect(inspector.cardEstimatedInterest()).toBe(10_853);
  });

  it('una compra con tasa propia usa esa tasa y no la de la tarjeta', async () => {
    const inspector = await montar([
      compra('compra', 600_000, {
        installments: 6,
        cardBucket: CARD_BUCKET.deferredInstallmentPurchases,
        purchaseApr: 12,
      }),
    ]);

    expect(inspector.cardEstimatedInterest()).toBe(5_693);
  });

  it('las compras a una cuota y a tasa cero no generan interés', async () => {
    const inspector = await montar([
      compra('contado', 200_000, { cardBucket: CARD_BUCKET.singleInstallmentPurchases }),
      compra('cero', 300_000, { installments: 3, cardBucket: CARD_BUCKET.zeroRatePurchases }),
    ]);

    expect(inspector.cardEstimatedInterest()).toBe(0);
  });

  it('sin tasa en la tarjeta ni en la compra no estima interés', async () => {
    const inspector = await montar(
      [compra('compra', 600_000, { installments: 6, cardBucket: CARD_BUCKET.deferredInstallmentPurchases })],
      tarjeta({ annualRate: undefined }),
    );

    expect(inspector.cardEstimatedInterest()).toBeNull();
  });

  it('el extracto suma las cuotas del mes, el interés y la cuota de manejo', async () => {
    const inspector = await montar([
      compra('compra', 600_000, { installments: 6, cardBucket: CARD_BUCKET.deferredInstallmentPurchases }),
    ]);

    expect(inspector.nextInstallments()).toBe(100_000);
    expect(inspector.cuotaDeManejo()).toBe(10_000);
    expect(inspector.cardStatementTotal()).toBe(100_000 + 10_853 + 10_000);
  });
});
