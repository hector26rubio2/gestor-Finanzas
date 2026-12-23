import { describe, expect, it } from 'vitest';
import { contenidoDeLoteVacio, contenidoDePlantilla, contenidoDePlantillaCartera } from './plantillas-de-carga';

const campos = {
  ref: { type: 'string' },
  name: { type: 'string' },
  amount: { type: 'number' },
  date: { type: 'string', format: 'date' },
  notes: { type: 'string' },
};

describe('plantillas de carga', () => {
  it('el CSV lleva solo la fila de encabezados', () => {
    expect(contenidoDePlantilla('csv', 'movements', campos, [])).toBe('ref;name;amount;date;notes\r\n');
  });

  it('el JSON lleva la referencia y los campos obligatorios con un valor de ejemplo', () => {
    const lote = JSON.parse(contenidoDePlantilla('json', 'movements', campos, ['amount', 'date']));
    expect(lote).toEqual({
      schemaVersion: 1,
      movements: [{ ref: 'mi-registro-01', amount: 0, date: '2000-01-01' }],
    });
  });

  it('el lote vacío declara todas las colecciones', () => {
    expect(JSON.parse(contenidoDeLoteVacio(['people', 'cards']))).toEqual({
      schemaVersion: 1,
      people: [],
      cards: [],
    });
  });
});

describe('plantilla histórica de compra de cartera', () => {
  it('define dos patas neutrales y no inventa dinero, tasa, corte o plazo', () => {
    const doc = JSON.parse(contenidoDePlantillaCartera('json'));
    const [cargo, pago] = doc.movements;
    expect(cargo).toMatchObject({
      kind: 'CardBalanceTransfer',
      flow: 'Outflow',
      effect: 'Neutral',
      cardBucket: 'BalanceTransfer',
      amount: '',
      currency: '',
      rate: '',
      purchaseApr: '',
      installments: '',
      balanceTransferCutoff: '',
      sourceOutstanding: '',
    });
    expect(pago).toMatchObject({ kind: 'CardPayment', flow: 'Inflow', effect: 'Neutral', amount: '' });
    expect(cargo.operationRef).toBe(pago.operationRef);
    expect(cargo.cardRef).not.toBe(pago.cardRef);
    expect(cargo.sourcePrincipal).toBeUndefined();
    expect(cargo.sourceInterest).toBeUndefined();
    expect(doc.cards).toEqual([]);
  });
  it('exporta las mismas dos filas en CSV sin mezclar valores ni columnas', () => {
    const [header, cargo, pago] = contenidoDePlantillaCartera('csv')
      .trimEnd()
      .split('\r\n')
      .map((x) => x.split(';'));
    expect(cargo).toHaveLength(header.length);
    expect(pago).toHaveLength(header.length);
    const fila = (celdas: string[]) => Object.fromEntries(header.map((k, i) => [k, celdas[i]]));
    expect(fila(cargo)).toMatchObject({ kind: 'CardBalanceTransfer', amount: '', sourceOutstanding: '' });
    expect(fila(pago)).toMatchObject({ kind: 'CardPayment', amount: '', flow: 'Inflow' });
    expect(fila(pago).operationRef).toBe(fila(cargo).operationRef);
  });
  it('la plantilla de préstamo exige el asiento explícito ligado al pago y el desglose de origen', () => {
    const doc = JSON.parse(contenidoDePlantillaCartera('json', 'deuda'));
    const [cargo, pago] = doc.movements;
    expect(cargo).toMatchObject({ sourcePrincipal: '', sourceInterest: '', sourceOutstanding: '' });
    expect(pago).toMatchObject({
      kind: 'LoanRepayment',
      flow: 'None',
      effect: 'Neutral',
      operationRef: cargo.operationRef,
    });
    expect(doc.obligations[0]).toMatchObject({
      ref: pago.obligationRef,
      counterpartyRef: pago.counterpartyRef,
      direction: 'Payable',
      principal: '',
      entries: [{ type: 'Payment', movementRef: pago.ref, principalDelta: '', interestDelta: '', date: '' }],
    });
  });
});
