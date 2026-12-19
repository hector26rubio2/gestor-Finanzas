import { describe, expect, it } from 'vitest';
import type { ApiObligation } from '@core/api/obligations.api';
import { moraDePrestamo, proximoVencimientoSinPagar } from './mora-de-prestamo';

const monto = (amount: number) => ({ amount: String(amount), currency: 'COP' });
const deuda = {
  id: 'ficticia',
  direction: 2,
  counterparty: { id: 'b', name: 'Demo' },
  currency: 'COP',
  status: 1,
  openedOn: '2026-10-09',
  dueOn: null,
  description: null,
  interestPolicies: [],
  totalOutstanding: monto(100000),
  interestOutstanding: monto(0),
  terms: { product: 1, monthlyRate: 0.015, termMonths: 1, cardMode: null },
  entries: [{ type: 1, date: '2026-10-09', principalDelta: monto(100000) }],
} satisfies ApiObligation;

describe('proyección de mora de préstamos fijos', () => {
  it('no cobra el día de vencimiento y aplica la tasa ordinaria a capital al día siguiente', () => {
    expect(moraDePrestamo(deuda, '2026-11-09')).toEqual([]);
    expect(moraDePrestamo(deuda, '2026-11-10')[0]).toMatchObject({
      dias: 1,
      tasaMensual: 0.015,
      capitalVencido: 100000,
      mora: 48.96,
      pagoEstimado: 101548.96,
    });
  });
  it('cero explícito no cae en el valor por defecto', () => {
    expect(moraDePrestamo({ ...deuda, terms: { ...deuda.terms, lateMonthlyRate: 0 } }, '2026-11-12')[0].mora).toBe(0);
  });
  it('un abono parcial reduce la base y no presume el total de pago', () => {
    const parcial = {
      ...deuda,
      entries: [...deuda.entries, { type: 4, date: '2026-11-11', principalDelta: monto(-50000) }],
    };
    expect(moraDePrestamo(parcial, '2026-11-12')[0]).toMatchObject({
      dias: 3,
      capitalVencido: 50000,
      mora: 122.4,
      pagoEstimado: null,
    });
  });
  it('proyecta el siguiente vencimiento sin cambiar la cuota nueva', () => {
    const tres = { ...deuda, terms: { ...deuda.terms, termMonths: 3 } };
    const proximo = proximoVencimientoSinPagar(tres, '2026-11-12');
    expect(proximo).toMatchObject({ fecha: '2026-12-09', cuotaNueva: 34338 });
    expect(proximo!.mora).toBeGreaterThan(moraDePrestamo(tres, '2026-11-12')[0].mora);
    expect(proximo!.total).toBeCloseTo(proximo!.cuotaNueva + proximo!.vencidoSinMora + proximo!.mora, 2);
    expect(proximoVencimientoSinPagar(tres, '2026-11-08')).toBeNull();
  });
  it('no suma otro interés si ya hay un interés pendiente registrado sin desglose', () => {
    expect(moraDePrestamo({ ...deuda, interestOutstanding: monto(100) }, '2026-11-20')).toEqual([]);
  });
});
