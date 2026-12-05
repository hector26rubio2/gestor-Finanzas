import { interpretarExtracto, normalizar, parseFecha, parseImporte, separadorDe } from './extracto-parse';

describe('importar extracto', () => {
  it('el separador sale de la primera línea con datos', () => {
    expect(separadorDe('Fecha;Descripción;Importe')).toBe(';');
    expect(separadorDe('Fecha,Descripción,Importe')).toBe(',');
  });

  it('los importes entienden miles y decimales de ambos formatos', () => {
    expect(parseImporte('1.234.567,89')).toBe(1234567.89);
    expect(parseImporte('1,234,567.89')).toBe(1234567.89);
    expect(parseImporte('5.000')).toBe(5000);
    expect(parseImporte('5,000')).toBe(5000);
    expect(parseImporte('123.45')).toBe(123.45);
    expect(parseImporte('-50.000')).toBe(-50000);
    expect(parseImporte('$ 50.000')).toBe(50000);
    expect(parseImporte('COP 0')).toBe(0);
    expect(parseImporte('')).toBeNull();
  });

  it('las fechas aceptan ISO y día/mes/año con día primero', () => {
    expect(parseFecha('2026-03-05')).toBe('2026-03-05');
    expect(parseFecha('05/03/2026')).toBe('2026-03-05');
    expect(parseFecha('3/14/2026')).toBe('2026-03-14');
    expect(parseFecha('05/03/26')).toBe('2026-03-05');
    expect(parseFecha('31/02/2026')).toBeNull();
    expect(parseFecha('sin fecha')).toBeNull();
  });

  it('una fila de débito es gasto y una de crédito es ingreso', () => {
    const extracto = interpretarExtracto(
      'Fecha;Descripción;Débito;Crédito\r\n2026-10-01;Mercado;50.000;\r\n2026-10-02;Nómina;;3.500.000',
    );
    expect(extracto.filas.map((fila) => fila.importe)).toEqual([-50000, 3500000]);
    expect(extracto.filas.map((fila) => fila.fecha)).toEqual(['2026-10-01', '2026-10-02']);
  });

  it('el importe con signo define el tipo y las filas incompletas se omiten', () => {
    const extracto = interpretarExtracto(
      'Fecha;Descripción;Importe\r\n2026-10-01;Recibo;-25.000\r\n2026-10-02;Rara\r\n;;-5',
    );
    expect(extracto.filas.map((fila) => fila.importe)).toEqual([-25000]);
    expect(extracto.omitidas).toBe(2);
  });

  it('una fila que ya existe en el libro se marca como duplicada', () => {
    const existentes = new Set(['2026-10-01|-50000|mercado']);
    const extracto = interpretarExtracto(
      'Fecha;Descripción;Importe\r\n2026-10-01;Mercado;-50.000\r\n2026-10-01;Otra;-50.000',
      existentes,
    );
    expect(extracto.filas.map((fila) => fila.duplicada)).toEqual([true, false]);
  });

  it('sin encabezados reconocibles no importa nada y avisa', () => {
    const extracto = interpretarExtracto('sin;columnas;reconocidas\r\n1;2;3');
    expect(extracto).toMatchObject({ encabezadoReconocido: false, filas: [], omitidas: 1 });
  });

  it('normalizar quita acentos y m a minúsculas', () => {
    expect(normalizar('DébitO ')).toBe('debito');
  });
});
