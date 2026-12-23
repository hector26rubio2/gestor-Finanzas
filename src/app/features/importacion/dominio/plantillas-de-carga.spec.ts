import { describe, expect, it } from 'vitest';
import { contenidoDeLoteVacio, contenidoDePlantilla } from './plantillas-de-carga';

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
