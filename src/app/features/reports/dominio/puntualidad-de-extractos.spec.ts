import type { ApiCardStatementPaymentTrace, ApiCardStatementTrace } from '@core/api/card-statement-trace.api';
import { puntualidadDeExtractos } from './puntualidad-de-extractos';

function pago(
  id: string,
  efectiva: string,
  importe: string,
  extra: Partial<ApiCardStatementPaymentTrace> = {},
): ApiCardStatementPaymentTrace {
  return {
    id,
    paymentMovementId: 'pago-' + id,
    amountApplied: { amount: importe, currency: 'COP' },
    effectiveDate: efectiva,
    paymentDate: '2026-12-20',
    linkedAt: '2027-01-10T18:00:00Z',
    ...extra,
  };
}

function extracto(
  payments: readonly ApiCardStatementPaymentTrace[] = [],
  extra: Partial<ApiCardStatementTrace> = {},
): ApiCardStatementTrace {
  return {
    id: 'corte-cop',
    cardId: 'visa-demo',
    periodStart: '2026-11-04',
    statementDate: '2026-12-04',
    dueDate: '2026-12-15',
    closingBalance: { amount: '10000', currency: 'COP' },
    billedAmount: { amount: '10000', currency: 'COP' },
    minimumPayment: { amount: '1000', currency: 'COP' },
    confirmedApplied: { amount: '10000', currency: 'COP' },
    uncovered: { amount: '0', currency: 'COP' },
    recordedAt: '2027-01-10T18:00:00Z',
    payments,
    ...extra,
  };
}

function calcular(extractos: readonly ApiCardStatementTrace[], asOf = '2026-12-31', end = '2026-12-31') {
  return puntualidadDeExtractos({ extractos, start: '2026-12-01', end, asOf, etiqueta: () => 'Visa demo' });
}

describe('puntualidad histórica de extractos', () => {
  it('mide el día efectivo en que la suma alcanza el mínimo, no el total, fecha de asiento ni de enlace', () => {
    const [fila] = calcular([
      extracto([pago('c', '2026-12-18', '5000'), pago('b', '2026-12-15', '600'), pago('a', '2026-12-10', '400')]),
    ]);
    expect(fila).toMatchObject({
      esperado: '2026-12-15',
      efectivo: '2026-12-15',
      registrado: null,
      dias: 0,
      pendiente: 0,
      estado: 'medido',
    });
  });

  it('mantiene diferencia firmada si se cubrió temprano o tarde', () => {
    const [temprano, tarde] = calcular([
      extracto([pago('a', '2026-12-12', '1000')], { id: 'a' }),
      extracto([pago('b', '2026-12-17', '1000')], { id: 'b' }),
    ]);
    expect(temprano).toMatchObject({ dias: -3, estado: 'medido' });
    expect(tarde).toMatchObject({ dias: 2, estado: 'medido' });
  });

  it('distingue saldo mínimo pendiente, sin evidencia y corte aún futuro', () => {
    const parcial = extracto([pago('parte', '2026-12-10', '601'), pago('fuera', '2026-12-25', '400')]);
    expect(calcular([parcial], '2026-12-17')[0]).toMatchObject({
      dias: null,
      efectivo: null,
      pendiente: 399,
      estado: 'pendiente',
    });
    expect(calcular([extracto()], '2026-12-17')[0]).toMatchObject({ pendiente: null, estado: 'sinEvidencia' });
    expect(calcular([parcial], '2026-12-13')[0]).toMatchObject({ pendiente: 399, estado: 'futuro' });
  });

  it('un reverso que ocurrió después del corte no borra un pago histórico; al ocurrir exige sustituirlo', () => {
    const libro = extracto([
      pago('queda', '2026-12-08', '200'),
      pago('reversado', '2026-12-15', '800', { reversalMovementId: 'rev', reversedOn: '2026-12-18' }),
      pago('nuevo', '2026-12-22', '800'),
    ]);
    expect(calcular([libro], '2026-12-17')[0]).toMatchObject({ efectivo: '2026-12-15', dias: 0 });
    expect(calcular([libro], '2026-12-18')[0]).toMatchObject({ efectivo: null, pendiente: 800, estado: 'pendiente' });
    expect(calcular([libro], '2026-12-22')[0]).toMatchObject({ efectivo: '2026-12-22', dias: 7 });
  });

  it('limita el corte al fin del intervalo y selecciona extractos por vencimiento', () => {
    const libro = extracto([pago('a', '2026-12-10', '500'), pago('b', '2026-12-24', '500')]);
    const otroPeriodo = extracto([], { id: 'fuera', dueDate: '2027-01-14' });
    const lista = calcular([libro, otroPeriodo], '2026-12-31', '2026-12-16');
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ estado: 'pendiente', pendiente: 500 });
  });

  it('separa monedas por extracto y suma centavos con exactitud', () => {
    const enUSD = (amount: string) => ({ amount, currency: 'USD' });
    const dolares = extracto(
      [
        pago('a', '2026-12-09', '0.10', { amountApplied: enUSD('0.10') }),
        pago('b', '2026-12-10', '0.20', { amountApplied: enUSD('0.20') }),
      ],
      {
        id: 'corte-usd',
        minimumPayment: enUSD('0.30'),
        billedAmount: enUSD('20.34'),
      },
    );
    const pesos = extracto([pago('c', '2026-12-11', '550')]);
    const [cop, usd] = calcular([dolares, pesos]);
    expect(cop).toMatchObject({ grupo: 'Visa demo · COP', moneda: 'COP', pendiente: 450, estado: 'pendiente' });
    expect(usd).toMatchObject({ grupo: 'Visa demo · USD', moneda: 'USD', pendiente: 0, efectivo: '2026-12-10' });
    expect(cop.grupoId).not.toBe(usd.grupoId);
  });

  it('no mide mínimo cero ni atribuye certeza sin fecha de reverso, moneda concordante o enlace único', () => {
    expect(
      calcular([extracto([pago('a', '2026-12-12', '1000')], { minimumPayment: { amount: '0', currency: 'COP' } })]),
    ).toEqual([]);
    const dudosos = [
      extracto([pago('a', '2026-12-12', '1000', { reversalMovementId: 'rev' })]),
      extracto([pago('a', '2026-12-12', '1000', { amountApplied: { amount: '1000', currency: 'USD' } })]),
      extracto([pago('a', '2026-12-12', '800'), pago('b', '2026-12-13', '800', { paymentMovementId: 'pago-a' })]),
      extracto([pago('a', '2026-12-12', '1000', { amountApplied: { amount: '1000.01', currency: 'COP' } })]),
    ];
    for (const dudoso of dudosos) {
      expect(calcular([dudoso])[0]).toMatchObject({ estado: 'sinEvidencia', pendiente: null, efectivo: null });
    }
  });
});
