import { describe, expect, it } from 'vitest';
import type { Movement } from '@core/state';
import { CARD_BUCKET, PRIORIDAD_EN_PESOS } from '@core/api';
import { aplicarAbono, comprasPendientes, ordenDeAbono, saldosPorConcepto } from './extracto';

const mov = (parcial: Partial<Movement>): Movement => ({
  id: parcial.id ?? crypto.randomUUID(),
  date: '2026-09-01',
  description: 'x',
  accountId: 'visa',
  category: 'c',
  kind: 'expense',
  amount: -100,
  status: 'confirmed',
  ...parcial,
});

describe('extracto de tarjeta', () => {
  it('un abono no se reasigna a una comisión posterior', () => {
    const pendientes = comprasPendientes([
      mov({ id: 'comision', cardBucket: CARD_BUCKET.fees, amount: -50000, date: '2026-09-03' }),
      mov({ id: 'pago', kind: 'payment', amount: 250000, date: '2026-09-02' }),
      mov({ id: 'avance', movementSubtype: 'advance', amount: -300000 }),
    ]);
    expect(pendientes.map((c) => [c.id, c.pendiente])).toEqual([
      ['avance', 50000],
      ['comision', 50000],
    ]);
  });

  it('un pago histórico ligado a su compra no se descuenta dos veces ni toca otras compras', () => {
    const pendientes = comprasPendientes([
      mov({ id: 'otra', amount: -600000, date: '2026-01-01' }),
      mov({ id: 'nevera', amount: -1200000, installmentTotal: 12, paidInstallments: 2, date: '2026-01-02' }),
      mov({ id: 'p1', kind: 'payment', amount: 100000, date: '2026-02-01', cargoPagado: 'nevera' }),
      mov({ id: 'p2', kind: 'payment', amount: 100000, date: '2026-03-01', cargoPagado: 'nevera' }),
    ]);
    expect(pendientes.map((c) => [c.id, c.pendiente, c.cuotaActual])).toEqual([
      ['otra', 600000, 1],
      ['nevera', 1000000, 3],
    ]);
  });

  it('un pago ligado mayor que lo ya contado baja el pendiente de esa compra', () => {
    const pendientes = comprasPendientes([
      mov({ id: 'otra', amount: -600000, date: '2026-01-01' }),
      mov({ id: 'nevera', amount: -1200000, installmentTotal: 12, paidInstallments: 1, date: '2026-01-02' }),
      mov({ id: 'p1', kind: 'payment', amount: 150000, date: '2026-02-01', cargoPagado: 'nevera' }),
    ]);
    expect(pendientes.map((c) => c.pendiente)).toEqual([600000, 1050000]);
  });

  it('el desglose guardado prevalece sobre la prioridad actual', () => {
    const pendientes = comprasPendientes([
      mov({ cardBucket: CARD_BUCKET.fees, amount: -50000 }),
      mov({ movementSubtype: 'advance', amount: -300000 }),
      mov({ kind: 'payment', amount: 250000, desglose: [{ concepto: CARD_BUCKET.cashAdvances, monto: 250000 }] }),
    ]);
    expect(pendientes.map((c) => c.pendiente)).toEqual([50000, 50000]);
  });

  it('arrastra el saldo a favor anterior a las compras y concilia el saldo neto del emisor', () => {
    const compras = comprasPendientes([
      mov({ id: 'abono', kind: 'payment', amount: 1_582_800, date: '2026-08-31' }),
      mov({ id: 'compra', amount: -4_746_600, date: '2026-09-01' }),
    ]);
    expect(compras.map((c) => c.pendiente)).toEqual([3_163_800]);
  });

  it('arrastra solo el excedente del pago que liquida cargos ya existentes', () => {
    const compras = comprasPendientes([
      mov({ id: 'cargo-anterior', amount: -100, date: '2026-08-01' }),
      mov({
        id: 'abono',
        kind: 'payment',
        amount: 150,
        date: '2026-08-02',
        desglose: [{ concepto: CARD_BUCKET.singleInstallmentPurchases, monto: 100 }],
      }),
      mov({ id: 'cargo-siguiente', amount: -200, date: '2026-08-03' }),
    ]);
    expect(compras.map((c) => [c.id, c.pendiente])).toEqual([['cargo-siguiente', 150]]);
  });

  it('aplica un abono nuevo tras cinco cuotas importadas', () => {
    const [compra] = comprasPendientes([
      mov({ amount: -1200000, installmentTotal: 12, paidInstallments: 5 }),
      mov({ kind: 'payment', date: '2026-09-02', amount: 100000 }),
    ]);
    expect(compra.pendiente).toBe(600000);
  });
  it('no descuenta dos veces las cuotas declaradas y pagadas en el historial', () => {
    const compra = mov({ amount: -1200000, installmentTotal: 12, paidInstallments: 5 });
    expect(comprasPendientes([compra, mov({ kind: 'income', amount: 500000 })])[0].pendiente).toBe(700000);
    expect(comprasPendientes([{ ...compra, paidInstallments: 12 }])).toEqual([]);
  });
  it('deja pendiente solo las cuotas que faltan y descuenta los pagos según la prioridad', () => {
    const compras = comprasPendientes([
      mov({ id: 'tv', date: '2026-06-10', amount: -1_200_000, installmentTotal: 12, installmentCurrent: 4 }),
      mov({ id: 'mercado', date: '2026-09-05', amount: -300_000 }),
      mov({ id: 'pago', date: '2026-09-10', kind: 'payment', amount: 400_000 }),
    ]);
    const tv = compras.find((c) => c.id === 'tv')!;
    expect(tv.concepto).toBe(CARD_BUCKET.deferredInstallmentPurchases);
    expect(tv.cuotaDelMes).toBe(100_000);
    expect(tv.pendiente).toBe(900_000);
    expect(compras.find((c) => c.id === 'mercado')?.pendiente).toBe(200_000);
  });

  it('una compra anulada y su reverso no quedan pendientes', () => {
    const compras = comprasPendientes([
      mov({ id: 'anulada', date: '2026-09-03', amount: -500_000, anulado: true }),
      mov({ id: 'reverso', date: '2026-09-04', amount: 500_000, anulado: true }),
      mov({ id: 'mercado', date: '2026-09-05', amount: -300_000 }),
    ]);
    expect(compras.map((c) => c.id)).toEqual(['mercado']);
  });

  it('un pago ya hecho respeta la prioridad propia de la tarjeta', () => {
    const movimientos = [
      mov({ id: 'contado', date: '2026-09-01', amount: -200_000 }),
      mov({ id: 'avance', date: '2026-09-02', amount: -300_000, movementSubtype: 'advance' }),
      mov({ id: 'pago', date: '2026-09-10', kind: 'payment', amount: 250_000 }),
    ];
    const primeroAvances = [
      CARD_BUCKET.cashAdvances,
      ...PRIORIDAD_EN_PESOS.filter((c) => c !== CARD_BUCKET.cashAdvances),
    ];
    const compras = comprasPendientes(movimientos, primeroAvances);
    expect(compras.find((c) => c.id === 'avance')?.pendiente).toBe(50_000);
    expect(compras.find((c) => c.id === 'contado')?.pendiente).toBe(200_000);
  });

  it('un avance en dólares va a avances internacionales', () => {
    const [avance] = comprasPendientes([mov({ amount: -100, movementSubtype: 'advance', originalCurrency: 'USD' })]);
    expect(avance.concepto).toBe(CARD_BUCKET.internationalCashAdvances);
  });

  it('aplica el abono según la prioridad de la tarjeta', () => {
    const compras = comprasPendientes([
      mov({ id: 'avance', amount: -500_000, movementSubtype: 'advance' }),
      mov({ id: 'diferida', amount: -600_000, installmentTotal: 6 }),
      mov({ id: 'contado', amount: -200_000 }),
      mov({ id: 'cero', amount: -300_000, installmentTotal: 3, cardBucket: CARD_BUCKET.zeroRatePurchases }),
    ]);
    const saldos = saldosPorConcepto(compras, PRIORIDAD_EN_PESOS);
    expect(saldos.map((s) => s.concepto)).toEqual([
      CARD_BUCKET.singleInstallmentPurchases,
      CARD_BUCKET.deferredInstallmentPurchases,
      CARD_BUCKET.cashAdvances,
      CARD_BUCKET.zeroRatePurchases,
    ]);
    const abono = aplicarAbono(saldos, 900_000);
    expect(abono.map((a) => a.aplicado)).toEqual([200_000, 600_000, 100_000, 0]);
    expect(abono[2].despues).toBe(400_000);
  });

  describe('sin orden de prioridad', () => {
    const orden = ordenDeAbono(PRIORIDAD_EN_PESOS, false);

    it('un pago ya hecho va a la deuda más vieja', () => {
      const compras = comprasPendientes(
        [
          mov({ id: 'avance', date: '2026-08-01', amount: -300_000, movementSubtype: 'advance' }),
          mov({ id: 'contado', date: '2026-09-01', amount: -200_000 }),
          mov({ id: 'pago', date: '2026-09-10', kind: 'payment', amount: 250_000 }),
        ],
        orden,
      );
      expect(compras.find((c) => c.id === 'avance')?.pendiente).toBe(50_000);
      expect(compras.find((c) => c.id === 'contado')?.pendiente).toBe(200_000);
    });

    it('el abono paga compra por compra desde la más vieja, aunque cambie de concepto', () => {
      const compras = comprasPendientes(
        [
          mov({ id: 'contado-viejo', date: '2026-07-01', amount: -100_000 }),
          mov({ id: 'avance', date: '2026-08-01', amount: -300_000, movementSubtype: 'advance' }),
          mov({ id: 'contado-nuevo', date: '2026-09-01', amount: -200_000 }),
        ],
        orden,
      );
      const saldos = saldosPorConcepto(compras, orden);
      expect(saldos.map((s) => s.concepto)).toEqual([CARD_BUCKET.singleInstallmentPurchases, CARD_BUCKET.cashAdvances]);
      expect(aplicarAbono(saldos, 250_000, true).map((a) => a.aplicado)).toEqual([100_000, 150_000]);
      expect(aplicarAbono(saldos, 250_000).map((a) => a.aplicado)).toEqual([250_000, 0]);
    });

    it('con prioridad devuelve el orden configurado', () => {
      expect(ordenDeAbono(PRIORIDAD_EN_PESOS, true)).toBe(PRIORIDAD_EN_PESOS);
    });
  });
});
