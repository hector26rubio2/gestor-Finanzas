import { describe, expect, it } from 'vitest';
import type { Account } from '@core/state';
import { MovementVisibilityBuilder } from './movement-visibility-builder';

const tarjeta: Account = { id: 'c', name: 'Visa', type: 'credit', currency: 'COP', openingBalance: 0 };
const ahorros: Account = { id: 'a', name: 'Ahorros', type: 'savings', currency: 'COP', openingBalance: 0 };
const ver = (kind: string, cuenta: Account, operacion = 'normal') =>
  new MovementVisibilityBuilder(kind, cuenta, false, operacion).withAll().build();

describe('MovementVisibilityBuilder', () => {
  it('una compra con tarjeta ofrece recurrencia y cuotas', () => {
    expect(ver('expense', tarjeta).showRecurrence).toBe(true);
    expect(ver('expense', tarjeta).showInstallments).toBe(true);
  });

  it('al editar no se ofrece la recurrencia: se gestiona en Calendario', () => {
    const edicion = new MovementVisibilityBuilder('expense', ahorros, true, 'normal').withAll().build();
    expect(edicion.showRecurrence).toBe(false);
  });

  it('préstamo y crédito piden tasa y plazo, con categoría y sin recurrencia', () => {
    for (const [tipo, operacion] of [
      ['expense', 'loan'],
      ['income', 'loan'],
      ['income', 'credit'],
    ]) {
      const visible = ver(tipo, ahorros, operacion);
      expect(visible.showLoanTerms).toBe(true);
      expect(visible.showCategory).toBe(true);
      expect(visible.showRecurrence).toBe(false);
    }
  });

  it('una compra con tarjeta prestada pide la persona y no pide cuenta propia ni cuotas, pero admite categoría', () => {
    const visible = new MovementVisibilityBuilder('expense', undefined, false, 'borrowedCard').withAll().build();
    expect(visible.showAccount).toBe(false);
    expect(visible.counterparty).toBe('person');
    expect(visible.showCategory).toBe(true);
    expect(visible.showInstallments).toBe(false);
    expect(visible.showAttribution).toBe(false);
    expect(visible.showLoanTerms).toBe(true);
    expect(visible.showBorrowedCardName).toBe(true);
    expect(ver('expense', ahorros).showAccount).toBe(true);
    expect(ver('expense', ahorros).showBorrowedCardName).toBe(false);
  });

  it('un crédito se relaciona con una entidad y un préstamo con una persona', () => {
    expect(ver('income', ahorros, 'credit').counterparty).toBe('institution');
    expect(ver('income', ahorros, 'credit').showLoanProduct).toBe(true);
    expect(ver('expense', ahorros, 'loan').counterparty).toBe('person');
  });

  it('un préstamo desde una tarjeta pregunta si fue compra o avance', () => {
    expect(ver('expense', tarjeta, 'loan').showCardMode).toBe(true);
    expect(ver('expense', ahorros, 'loan').showCardMode).toBe(false);
  });

  it('el avance pide cuotas y tasa, y admite categoría', () => {
    const visible = ver('expense', tarjeta, 'advance');
    expect(visible.showInstallments).toBe(true);
    expect(visible.showTargetAccount).toBe(true);
    expect(visible.showCategory).toBe(true);
  });

  it('una transferencia recibida pregunta quién envió y admite categoría', () => {
    const visible = ver('income', ahorros, 'received');
    expect(visible.counterparty).toBe('any');
    expect(visible.showCategory).toBe(true);
    expect(visible.showTargetAccount).toBe(false);
  });
});

const conMoneda = (cuenta: Account, moneda?: string) =>
  new MovementVisibilityBuilder('expense', cuenta, false, 'normal', moneda).withCurrency().build();

describe('moneda de una compra con tarjeta', () => {
  it('una tarjeta de una sola moneda no pregunta la moneda de la compra', () => {
    expect(conMoneda(tarjeta)).toMatchObject({ showPurchaseCurrency: false, showCurrency: false });
  });

  it('una tarjeta solo en dólares pide la TRM sin preguntar la moneda', () => {
    expect(conMoneda({ ...tarjeta, currency: 'USD' })).toMatchObject({
      showPurchaseCurrency: false,
      showCurrency: true,
    });
  });

  it('una tarjeta bimoneda deja elegir la moneda y pide la TRM solo en dólares', () => {
    const bimoneda: Account = { ...tarjeta, dualCurrency: true };
    expect(conMoneda(bimoneda, 'COP')).toMatchObject({ showPurchaseCurrency: true, showCurrency: false });
    expect(conMoneda(bimoneda, 'USD')).toMatchObject({ showPurchaseCurrency: true, showCurrency: true });
  });
});
