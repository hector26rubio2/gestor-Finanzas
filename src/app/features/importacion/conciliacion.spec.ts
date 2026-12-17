import { describe, expect, it } from 'vitest';
import { conciliaSaldo, desgloseDelLote, subtotales } from './conciliacion';

describe('Conciliación de la carga', () => {
  it('separa principal de variaciones, excluye duplicados y resta reversos de cargos', () => {
    const doc = {
      obligations: [
        {
          ref: 'd',
          currency: 'USD',
          direction: 'Receivable',
          principal: '100',
          entries: [{ ref: 'p', principalDelta: '-12.50', interestDelta: '-0.10' }],
        },
      ],
      movements: [
        { ref: 'a', kind: 'CardFee', amount: '900', currency: 'COP' },
        { ref: 'b', kind: 'CardFee', amount: '100', currency: 'COP', reversalOfRef: 'a' },
        { ref: 'c', kind: 'CardInterest', amount: '12', currency: 'COP' },
      ],
    };
    const registros = ['obligations:d', 'obligations.entries:p', 'movements:a', 'movements:b', 'movements:c'].map(
      (ref) => ({
        ref,
        estado: ref === 'movements:c' ? 'duplicado' : 'nuevo',
        coleccion: ref.split(':')[0],
        etiqueta: ref,
      }),
    );
    expect(desgloseDelLote(doc, registros, 'deudas')[0].barras[0]).toMatchObject({
      nombre: 'Por cobrar',
      valor: '100',
    });
    expect(
      desgloseDelLote(doc, registros, 'componentes').map((g) => [g.moneda, ...g.barras.map((b) => b.valor)]),
    ).toEqual([
      ['USD', '-12.5', '-0.1'],
      ['COP', '800'],
    ]);
  });
  const cuenta = {
    ref: 'accounts:1',
    etiqueta: 'A',
    moneda: 'USD',
    saldoHoy: '9007199254740993.01',
    entra: '0.02',
    sale: '0.01',
    saldoDespues: '9007199254740993.02',
  };
  it('detecta diferencias de un centavo incluso fuera del rango entero seguro', () => {
    expect(conciliaSaldo(cuenta)).toBe(true);
    expect(conciliaSaldo({ ...cuenta, saldoDespues: cuenta.saldoHoy })).toBe(false);
    expect(conciliaSaldo({ ...cuenta, saldoDespues: null })).toBe(false);
  });
  it('el pago baja la deuda de una tarjeta y un reverso la restituye', () => {
    const tarjeta = { ...cuenta, ref: 'cards:1', saldoHoy: '100', entra: '30', sale: '0', saldoDespues: '70' };
    expect(conciliaSaldo(tarjeta)).toBe(true);
    expect(conciliaSaldo({ ...tarjeta, entra: '-30', saldoDespues: '130' })).toBe(true);
  });
  it('separa moneda, tipo y estado en los subtotales del archivo', () => {
    const m = {
      ref: 'm',
      fecha: '2026-01-01',
      descripcion: '',
      clase: 'CardFee',
      monto: '0.10',
      moneda: 'USD',
      contraparte: '',
      sentido: 'sale',
      estado: 'nuevo',
      saldoPendiente: '',
    };
    expect(
      subtotales([
        m,
        { ...m, monto: '0.20' },
        { ...m, moneda: 'COP', monto: '900' },
        { ...m, estado: 'duplicado' },
        { ...m, clase: 'CardInterest' },
      ]).map((t) => t.total),
    ).toEqual(['0.3', '900', '0.1', '0.1']);
  });
});
