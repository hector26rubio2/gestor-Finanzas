import { describe, expect, it } from 'vitest';
import type { ApiObligation } from '@core/api/obligations.api';
import { comportamientoDePago, deudasDe, masAtrasado, progresoDeCuotas, ultimoMovimiento } from './deudas';

function obligacion(extra: Partial<ApiObligation> = {}): ApiObligation {
  return {
    id: 'o1',
    counterparty: { id: 'p1', name: 'Andrés' },
    direction: 2,
    currency: 'COP',
    openedOn: '2026-08-15',
    dueOn: '2027-02-15',
    description: 'Zapatos',
    status: 1,
    totalOutstanding: { amount: '200000', currency: 'COP' },
    interestPolicies: [],
    entries: [
      { type: 2, date: '2026-08-15', principalDelta: { amount: '300000', currency: 'COP' } },
      { type: 4, date: '2026-09-15', principalDelta: { amount: '-50000', currency: 'COP' } },
    ],
    terms: { product: 0, monthlyRate: 0, termMonths: 6, cardMode: null, borrowedCard: true, borrowedCardName: 'Visa' },
    ...extra,
  } as ApiObligation;
}

describe('deudasDe', () => {
  it('calcula cuota, número de cuota, saldo pendiente y lo que se pactó', () => {
    const [deuda] = deudasDe([obligacion()], '2026-10-28');

    expect(deuda).toMatchObject({
      persona: 'Andrés',
      descripcion: 'Zapatos',
      direccion: 'owing',
      moneda: 'COP',
      valor: 300000,
      cuota: 50000,
      cuotaActual: 3,
      totalCuotas: 6,
      pendiente: 200000,
      tarjeta: 'Visa',
    });
  });

  it('tres abonos parciales suman una sola cuota cubierta', () => {
    const o = obligacion({
      entries: [
        { type: 2, date: '2026-08-15', principalDelta: { amount: '300000', currency: 'COP' } },
        ...['-10000', '-15000', '-25000'].map((amount) => ({
          type: 4,
          date: '2026-09-01',
          principalDelta: { amount, currency: 'COP' },
        })),
      ],
    });
    expect(deudasDe([o], '2026-10-28')[0]).toMatchObject({ pagos: 1, cuotasRestantes: 5 });
  });

  it('las cuotas que faltan bajan con cada cuota cubierta y nunca son negativas', () => {
    const conAbonos = (cantidad: number) =>
      obligacion({
        terms: { ...obligacion().terms!, termMonths: 6 },
        entries: [
          { type: 2, date: '2026-08-15', principalDelta: { amount: '300000', currency: 'COP' } },
          ...Array.from({ length: cantidad }, (_, i) => ({
            type: 4,
            date: `2026-09-${String(i + 1).padStart(2, '0')}`,
            principalDelta: { amount: '-50000', currency: 'COP' },
          })),
        ],
      });

    expect(deudasDe([conAbonos(0)], '2026-10-28')[0].cuotasRestantes).toBe(6);
    expect(deudasDe([conAbonos(2)], '2026-10-28')[0].cuotasRestantes).toBe(4);
    expect(deudasDe([conAbonos(9)], '2026-10-28')[0].cuotasRestantes).toBe(0);
  });

  it('sin plazo pactado no hay cuotas que faltan', () => {
    const [deuda] = deudasDe([obligacion({ terms: null })], '2026-10-28');
    expect(deuda.cuotasRestantes).toBeNull();
  });

  it('lista los abonos con fecha, monto, motivo y referencia real si existe', () => {
    const [deuda] = deudasDe(
      [
        obligacion({
          entries: [
            { type: 2, date: '2026-08-15', principalDelta: { amount: '300000', currency: 'COP' } },
            {
              type: 4,
              date: '2026-09-15',
              principalDelta: { amount: '-50000', currency: 'COP' },
              note: 'Cuota de septiembre',
              movement: 'mov-septiembre',
            },
            { type: 4, date: '2026-10-15', principalDelta: { amount: '-20000', currency: 'COP' }, note: null },
          ],
        }),
      ],
      '2026-10-28',
    );

    expect(deuda.abonos).toEqual([
      { fecha: '2026-10-15', monto: 20000, nota: null, movimientoId: null },
      { fecha: '2026-09-15', monto: 50000, nota: 'Cuota de septiembre', movimientoId: 'mov-septiembre' },
    ]);
  });

  it('con tasa mensual la cuota es la fija del sistema francés', () => {
    const [deuda] = deudasDe([obligacion({ terms: { ...obligacion().terms!, monthlyRate: 0.02 } })], '2026-10-28');
    expect(deuda.cuota).toBeCloseTo(53558, 0);
  });

  it('sin plazo pactado no inventa cuotas', () => {
    const [deuda] = deudasDe([obligacion({ terms: null })], '2026-10-28');
    expect(deuda.cuota).toBeNull();
    expect(deuda.totalCuotas).toBeNull();
  });
});

describe('comportamientoDePago', () => {
  it('está al día si los pagos cubren las cuotas ya vencidas', () => {
    const [deuda] = deudasDe([obligacion({ openedOn: '2026-09-15' })], '2026-10-28');
    expect(comportamientoDePago([deuda])).toEqual({ estado: 'alDia', atrasadas: 0 });
  });

  it('marca atraso con cuántas cuotas faltan por pagar', () => {
    const [deuda] = deudasDe([obligacion({ openedOn: '2026-06-15' })], '2026-10-28');
    expect(comportamientoDePago([deuda])).toEqual({ estado: 'atrasado', atrasadas: 3 });
  });

  it('la cuota que vence hoy no está atrasada hasta el día siguiente', () => {
    const vence = obligacion({ openedOn: '2026-09-28', entries: [] });

    expect(comportamientoDePago(deudasDe([vence], '2026-10-28'))).toEqual({ estado: 'alDia', atrasadas: 0 });
    expect(comportamientoDePago(deudasDe([vence], '2026-10-29'))).toEqual({ estado: 'atrasado', atrasadas: 1 });
  });

  it('sin cuotas pactadas lo dice en vez de suponer', () => {
    const [deuda] = deudasDe([obligacion({ terms: null })], '2026-10-28');
    expect(comportamientoDePago([deuda])).toEqual({ estado: 'sinPlazo', atrasadas: 0 });
    expect(comportamientoDePago([])).toEqual({ estado: 'sinDeudas', atrasadas: 0 });
  });
});

describe('masAtrasado', () => {
  it('elige a la persona con más cuotas vencidas sin pagar', () => {
    const deudas = deudasDe(
      [
        obligacion({ id: 'a', openedOn: '2026-06-15' }),
        obligacion({ id: 'b', openedOn: '2026-09-15', counterparty: { id: 'p2', name: 'Laura' } }),
      ],
      '2026-10-28',
    );
    expect(masAtrasado(deudas)).toEqual({ persona: 'Andrés', atrasadas: 3 });
  });

  it('sin atrasos no señala a nadie', () => {
    expect(masAtrasado(deudasDe([obligacion({ openedOn: '2026-09-15' })], '2026-10-28'))).toBeNull();
  });
});

describe('ultimoMovimiento', () => {
  it('es el abono más reciente o, sin abonos, la fecha de apertura', () => {
    const [conAbono] = deudasDe([obligacion()], '2026-10-28');
    const [sinAbono] = deudasDe([obligacion({ id: 'o2', entries: [] })], '2026-10-28');

    expect(ultimoMovimiento([conAbono, sinAbono])).toBe('2026-09-15');
    expect(ultimoMovimiento([sinAbono])).toBe('2026-08-15');
    expect(ultimoMovimiento([])).toBeNull();
  });
});

describe('progresoDeCuotas', () => {
  it('cuenta las cuotas pagadas sobre las pactadas y limita el porcentaje a 100', () => {
    const [deuda] = deudasDe([obligacion()], '2026-10-28');
    expect(progresoDeCuotas(deuda)).toEqual({ pagadas: 1, total: 6, porcentaje: (1 / 6) * 100 });
    expect(progresoDeCuotas({ ...deuda, pagos: 9 })).toEqual({ pagadas: 9, total: 6, porcentaje: 100 });
  });

  it('sin cuotas pactadas no hay progreso', () => {
    const [deuda] = deudasDe([obligacion({ terms: null })], '2026-10-28');
    expect(progresoDeCuotas(deuda)).toBeNull();
  });
});

describe('deudasDe: condiciones del crédito', () => {
  it('expone producto, tasa mensual en porcentaje, plazo y cuota', () => {
    const [deuda] = deudasDe(
      [obligacion({ terms: { product: 1, monthlyRate: 0.02, termMonths: 12, cardMode: null } })],
      '2026-10-28',
    );

    expect(deuda).toMatchObject({ producto: 1, tasaMensual: 2, totalCuotas: 12 });
  });

  it('sin condiciones no inventa tasa ni producto', () => {
    const [deuda] = deudasDe([obligacion({ terms: null })], '2026-10-28');

    expect(deuda).toMatchObject({ producto: null, tasaMensual: null, totalCuotas: null });
  });
});
