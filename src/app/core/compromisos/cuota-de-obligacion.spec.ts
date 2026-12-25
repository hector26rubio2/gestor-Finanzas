import { describe, expect, it } from 'vitest';
import type { ApiObligation } from '@core/api/obligations.api';
import { cuotaDeObligacion, cuotasCubiertas, tasaMensualDeObligacion } from './cuota-de-obligacion';

const dinero = (amount: string) => ({ amount, currency: 'COP' });

const conTasaAnual = (kind: number, rate: string) =>
  ({
    openedOn: '2026-01-15',
    status: 1,
    totalOutstanding: dinero('1105381'),
    entries: [
      { type: 1, date: '2026-01-15', principalDelta: dinero('1200000') },
      { type: 4, date: '2026-02-15', principalDelta: dinero('-94619') },
    ],
    terms: { product: 3, monthlyRate: null, termMonths: 12, cardMode: null },
    interestPolicies: [{ effectiveFrom: '2026-01-15', policy: { kind, period: 1, rate: { rate } } }],
  }) as unknown as ApiObligation;

describe('tasa anual de una obligación', () => {
  it('convierte la efectiva anual a mensual', () => {
    expect(tasaMensualDeObligacion(conTasaAnual(1, '0.12682503'))).toBeCloseTo(0.01, 7);
  });

  it('la cuota y las cuotas cubiertas incluyen el interés', () => {
    expect(cuotaDeObligacion(conTasaAnual(1, '0.12682503'))).toBe(106619);
    expect(cuotasCubiertas(conTasaAnual(1, '0.12682503'))).toBe(1);
  });

  it('sin política de tasa no inventa interés', () => {
    expect(tasaMensualDeObligacion(conTasaAnual(0, '0'))).toBeNull();
    expect(cuotaDeObligacion(conTasaAnual(0, '0'))).toBe(100000);
  });
});
