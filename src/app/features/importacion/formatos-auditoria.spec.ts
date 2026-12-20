import { describe, expect, it } from 'vitest';
import { leer, unir, type Campo } from './borrador';

describe('Carga histórica: tabla de un único tipo', () => {
  const campos: Record<string, Campo> = {
    ref: { type: 'string' },
    name: { type: 'string' },
    kind: { enum: ['Person', 'Institution'] },
  };
  const personas = { etiqueta: 'Personas', requeridos: ['ref', 'name', 'kind'] };
  it('acepta varias filas del tipo elegido y texto de Excel separado por tabulaciones', () => {
    const doc = leer('ref\tname\tkind\nana\tAna\tPerson\nrio\tBanco Río\tInstitution', 'people', campos, personas);
    expect(doc).toEqual({
      schemaVersion: 1,
      people: [
        { ref: 'ana', name: 'Ana', kind: 'Person' },
        { ref: 'rio', name: 'Banco Río', kind: 'Institution' },
      ],
    });
  });
  it('rechaza columnas que pertenecen a otro tipo, encabezados ambiguos y tipos mezclados', () => {
    expect(() => leer('ref;name;kind;currency\na;Cuenta;Savings;COP', 'people', campos, personas)).toThrow(
      'encabezados',
    );
    expect(() => leer('ref;name;name\na;Ana;Laura', 'people', campos, personas)).toThrow('encabezados');
    expect(() => leer('ref;name;kind\na;Ana;Person\nb;Cuenta;Savings', 'people', campos, personas)).toThrow('Fila 3');
  });
  it('rechaza encabezados y celdas sin campos obligatorios', () => {
    expect(() => leer('ref;name\na;Ana', 'people', campos, personas)).toThrow('columnas obligatorias: kind');
    expect(() => leer('ref;name;kind\na;;Person', 'people', campos, personas)).toThrow('Fila 2');
  });
  it('rechaza fechas inválidas sin corregirlas en silencio', () => {
    expect(() =>
      leer(
        'ref;date\nx;2026-02-30',
        'movements',
        { ref: {}, date: { format: 'date' } },
        { etiqueta: 'Movimientos', requeridos: ['ref', 'date'] },
      ),
    ).toThrow('fecha válida');
  });
  it('admite colecciones y lotes distintos en JSON sin forzarlos al selector de tabla', () => {
    const primero = leer('{"schemaVersion":1,"people":[{"ref":"p"}],"accounts":[{"ref":"a"}]}', 'people', campos);
    const segundo = leer('{"schemaVersion":1,"movements":[{"ref":"m"}]}', 'people', campos);
    expect(
      unir(
        [
          { modo: 'archivo', datos: primero },
          { modo: 'pegar', datos: segundo },
        ],
        ['people', 'accounts', 'movements'],
      ),
    ).toEqual({ schemaVersion: 1, people: [{ ref: 'p' }], accounts: [{ ref: 'a' }], movements: [{ ref: 'm' }] });
  });
});

describe('Portabilidad desde Preferencias', () => {
  it('diferencia el respaldo de privacidad del lote de Carga histórica', () => {
    expect(() =>
      leer('{"format":"finanzas-export","version":1,"user":{},"organizations":[]}', 'movements', {}),
    ).toThrow('Exportar para Carga histórica');
    expect(leer('{"schemaVersion":1,"baseCurrency":"COP","movements":[]}', 'accounts', {})).toEqual({
      schemaVersion: 1,
      baseCurrency: 'COP',
      movements: [],
    });
  });
});

describe('Carga JSON: no descarta propiedades repetidas', () => {
  it('rechaza dos montos en el mismo movimiento incluso si una llave está escapada', () => {
    expect(() =>
      leer(String.raw`{"schemaVersion":1,"movements":[{"amount":"100","\u0061mount":"200"}]}`, 'movements', {}),
    ).toThrow('repite la propiedad "amount"');
  });
  it('permite la misma propiedad en registros diferentes y lee comillas dentro del texto', () => {
    const doc = leer(
      '{"schemaVersion":1,"movements":[{"amount":"100","description":"Pago \\\"\\\" pendiente"},{"amount":"200"}]}',
      'movements',
      {},
    );
    expect(doc.movements).toHaveLength(2);
  });
});
