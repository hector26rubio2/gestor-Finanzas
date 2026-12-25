import { Component, signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import type { ApiMovement } from '@core/api/api-client';
import { CARD_BUCKET } from '@core/api';
import { P } from '@core/modelo/permissions';
import type { Account } from '@core/state';
import { TestBed } from '@angular/core/testing';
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
  it.each([0, 20_000])('sin deuda muestra %i de minimo si solo se espera la cuota de manejo', async (monthlyFee) => {
    const inspector = await montar([], tarjeta({ monthlyFee }));
    const monto = (amount: number) => ({ amount: String(amount), currency: 'COP' });
    inspector.estadoDeTarjeta.set({
      debt: monto(0),
      availableCredit: monto(5_000_000),
      minimumPayment: monto(0),
      currentPeriod: {
        range: { start: '2026-12-01', end: '2026-12-31' },
        statementDate: '2026-12-31',
        dueDate: '2027-01-15',
      },
    });
    expect(inspector.cardStatementTotal()).toBe(monthlyFee);
    expect(inspector.minimoEstimadoDelCorte()).toBe(monthlyFee);
  });

  it('propone como abono la deuda real y conserva lo que el usuario ya escribió', async () => {
    const inspector = await montar([]);
    const monto = (amount: number) => ({ amount: String(amount), currency: 'COP' });
    const conDeuda = (deuda: number) => {
      inspector.estadoDeTarjeta.set({
        debt: monto(deuda),
        availableCredit: monto(0),
        minimumPayment: monto(0),
        currentPeriod: { range: { start: '', end: '' }, statementDate: '', dueDate: '' },
      });
      TestBed.tick();
    };
    expect(inspector.cardPaymentAmount()).toBe(0);
    conDeuda(242_000);
    expect(inspector.cardPaymentAmount()).toBe(242_000);
    conDeuda(0);
    expect(inspector.cardPaymentAmount()).toBe(0);
    expect(inspector.abonoConfirmable()).toBe(false);
    inspector.cardPaymentAmount.set(50_000);
    conDeuda(300_000);
    expect(inspector.cardPaymentAmount()).toBe(50_000);
  });

  it('conserva el abono escrito antes de que llegue el estado de la tarjeta', async () => {
    const inspector = await montar([]);
    const cero = { amount: '0', currency: 'COP' };
    inspector.cardPaymentAmount.set(50_000);
    inspector.estadoDeTarjeta.set({
      debt: { amount: '242000', currency: 'COP' },
      availableCredit: cero,
      minimumPayment: cero,
      currentPeriod: { range: { start: '', end: '' }, statementDate: '', dueDate: '' },
    });
    TestBed.tick();
    expect(inspector.cardPaymentAmount()).toBe(50_000);
  });

  it('un mínimo de cero informado por el servidor no se sustituye por la estimación', async () => {
    const inspector = await montar([compra('compra', 242_000)]);
    const monto = (amount: number) => ({ amount: String(amount), currency: 'COP' });
    inspector.estadoDeTarjeta.set({
      debt: monto(0),
      availableCredit: monto(0),
      minimumPayment: monto(0),
      currentPeriod: { range: { start: todayIso(), end: todayIso() }, statementDate: todayIso(), dueDate: todayIso() },
    });
    expect(inspector.minimoEstimadoDelCorte()).toBeGreaterThan(0);
    expect(inspector.minimoVisibleDelCorte()).toBe(0);
  });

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
  it('el abono concilia la deuda exacta después de un saldo a favor previo y aplica solo el neto', async () => {
    const inspector = await montar([
      compra('saldo-a-favor', 1_582_800, { kind: 21, effect: 0, flow: 1, date: '2026-11-01' }),
      compra('compra', 4_746_600, { date: '2026-12-01' }),
    ]);
    const deuda = { amount: '3163800', currency: 'COP' };
    inspector.estadoDeTarjeta.set({
      debt: deuda,
      availableCredit: deuda,
      minimumPayment: deuda,
      currentPeriod: { range: { start: todayIso(), end: todayIso() }, statementDate: todayIso(), dueDate: todayIso() },
    });
    inspector.cardPaymentAmount.set(3_163_800);
    expect(inspector.deudaDesglosada()).toBe(3_163_800);
    expect(inspector.descuadreDeAbono()).toBe(false);
    expect(inspector.paymentAllocation().map((fila) => [fila.antes, fila.aplicado, fila.despues])).toEqual([
      [3_163_800, 3_163_800, 0],
    ]);
  });

  it('un cargo con fecha futura no impide abonar la deuda de hoy', async () => {
    const inspector = await montar([
      compra('compra', 45_000, { date: '2026-12-01' }),
      compra('futura', 255_000, { date: '2099-01-01' }),
    ]);
    const deuda = { amount: '45000', currency: 'COP' };
    inspector.estadoDeTarjeta.set({
      debt: deuda,
      availableCredit: deuda,
      minimumPayment: deuda,
      currentPeriod: { range: { start: todayIso(), end: todayIso() }, statementDate: todayIso(), dueDate: todayIso() },
    });
    expect(inspector.deudaDesglosada()).toBe(45_000);
    expect(inspector.descuadreDeAbono()).toBe(false);
  });

  it('detecta una diferencia residual del libro y no permite confirmar una aplicación incorrecta', async () => {
    const inspector = await montar([compra('compra', 4_746_600)]);
    const deuda = { amount: '3163800', currency: 'COP' };
    inspector.estadoDeTarjeta.set({
      debt: deuda,
      availableCredit: deuda,
      minimumPayment: deuda,
      currentPeriod: { range: { start: todayIso(), end: todayIso() }, statementDate: todayIso(), dueDate: todayIso() },
    });
    inspector.cardPaymentAmount.set(3_163_800);
    expect(inspector.deudaDesglosada()).toBe(4_746_600);
    expect(inspector.descuadreDeAbono()).toBe(true);
    await inspector.confirmarAbono();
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
    expect(inspector.detalleDeCuotasAlCorte().map((fila) => [fila.id, fila.importe])).toEqual([['antes', 100000]]);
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
  it('proyecta por movimiento con tasas distintas e ignora pisos antiguos', async () => {
    const inspector = await montar(
      [
        compra('cero', 300_000, { installments: 3, purchaseApr: 0 }),
        compra('preferencial', 600_000, { installments: 6, purchaseApr: 12 }),
        compra('alta', 600_000, { installments: 6, purchaseApr: 24 }),
      ],
      tarjeta({ monthlyFee: 20_000 }),
    );
    const filas = new Map(inspector.detalleDeCuotasAlCorte().map((fila) => [fila.id, fila]));
    expect(filas.get('cero')).toMatchObject({ importe: 100_000, interes: 0, total: 100_000 });
    expect(filas.get('preferencial')?.interes).toBeCloseTo(5_693, 0);
    expect(filas.get('alta')?.interes).toBeCloseTo(10_853, 0);
    const monto = (amount: number) => ({ amount: String(amount), currency: 'COP' });
    inspector.estadoDeTarjeta.set({
      debt: monto(1_500_000),
      availableCredit: monto(3_500_000),
      minimumPayment: monto(40_000),
      currentPeriod: { range: { start: todayIso(), end: todayIso() }, statementDate: todayIso(), dueDate: todayIso() },
    });
    expect(inspector.minimoEstimadoDelCorte()).toBeCloseTo(320_000 + inspector.interesesAlCorte()!, 2);
    expect(inspector.minimoVisibleDelCorte()).toBe(40_000);
    expect(inspector.minimoDifiereDelDetalle()).toBe(true);
  });
  it('convierte una compra USD con los pesos y la TRM registrados, no con la tasa del dia', async () => {
    const fecha = todayIso();
    const inspector = await montar([
      compra('usd', 100, {
        installments: 4,
        purchaseApr: 0,
        amount: {
          original: { amount: '100', currency: 'USD' },
          base: { amount: '400000', currency: 'COP' },
          rate: '4000',
          rateAsOf: fecha,
        },
      }),
    ]);
    expect(inspector.detalleDeCuotasAlCorte()[0]).toMatchObject({
      importe: 100_000,
      interes: 0,
      cambio: { moneda: 'USD', importe: '100', tasa: '4000', fecha },
    });
    expect(inspector.hayConversionesPendientes()).toBe(false);
  });

  it('no calcula COP como si fueran dolares si falta una conversion a la moneda de la tarjeta', async () => {
    const inspector = await montar([compra('cop', 100_000)], tarjeta({ currency: 'USD' }));
    expect(inspector.detalleDeCuotasAlCorte()).toEqual([]);
    expect(inspector.hayConversionesPendientes()).toBe(true);
    expect(inspector.minimoEstimadoDelCorte()).toBeNull();
  });
  it('separa compras, TRM y cuota de manejo en cortes nativos COP y USD', async () => {
    const fecha = todayIso();
    const inspector = await montar(
      [
        compra('pesos', 120_000, { installments: 2, purchaseApr: 0 }),
        compra('dolares', 120, {
          installments: 2,
          purchaseApr: 0,
          amount: {
            original: { amount: '120', currency: 'USD' },
            base: { amount: '480000', currency: 'COP' },
            rate: '4000',
            rateAsOf: fecha,
          },
        }),
      ],
      tarjeta({ dualCurrency: true, monthlyFee: 20_000 }),
    );
    const monto = { amount: '600000', currency: 'COP' };
    inspector.estadoDeTarjeta.set({
      debt: monto,
      availableCredit: monto,
      minimumPayment: monto,
      currentPeriod: { range: { start: fecha, end: fecha }, statementDate: fecha, dueDate: fecha },
    });
    const { COP, USD } = inspector.cortesPorMoneda();
    expect(COP.filas.map((fila) => fila.id)).toEqual(['pesos']);
    expect(COP).toMatchObject({ base: 60_000, interes: 0, manejo: 20_000, minimo: 80_000 });
    expect(USD.filas).toMatchObject([{ id: 'dolares', importe: 60, cambio: { tasa: '4000' } }]);
    expect(USD).toMatchObject({ base: 60, interes: 0, manejo: 0, minimo: 60 });
  });

  it('con intereses y cuota de manejo ya registrados no vuelve a estimarlos y descuenta lo abonado tras el corte', async () => {
    const inspector = await montar([
      compra('compra', 300_000, { date: '2026-12-10', installments: 3, purchaseApr: 24 }),
      compra('intereses', 6_000, { date: '2026-12-15', kind: 22 }),
      compra('manejo', 5_000, { date: '2026-12-15', kind: 23 }),
      compra('nueva', 80_000, { date: '2026-12-16' }),
      compra('abono', 60_000, { date: '2026-12-17', kind: 21, effect: 0, flow: 1 }),
      compra('abono-de-la-nueva', 80_000, { date: '2026-12-17', kind: 21, effect: 0, flow: 1, paidCharge: 'nueva' }),
    ]);
    const monto = (amount: number) => ({ amount: String(amount), currency: 'COP' });
    inspector.estadoDeTarjeta.set({
      debt: monto(251_000),
      availableCredit: monto(0),
      minimumPayment: monto(51_000),
      currentPeriod: {
        range: { start: '2026-11-16', end: '2026-12-15' },
        statementDate: '2026-12-15',
        dueDate: '2027-01-05',
      },
    });
    expect(inspector.minimoEstimadoDelCorte()).toBe(51_000);
    expect(inspector.cortesPorMoneda().COP).toMatchObject({ manejo: 0, abonado: 60_000, minimo: 51_000 });
    expect(inspector.cardStatementTotal()).toBe(51_000);
    expect(inspector.minimoDifiereDelDetalle()).toBe(false);
  });
});
