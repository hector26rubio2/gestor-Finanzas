import { interpretarExtracto } from '../dominio/extracto-parse';
import { clavesDelLibro, cuerpoDeMovimientoImportado, filasConOcurrencia } from './importar-movimientos';

const cuentaCorriente = {
  id: 'cta-1',
  name: 'Nómina',
  type: 'checking' as const,
  currency: 'COP',
  openingBalance: 0,
};
const tarjeta = {
  id: 'tar-1',
  name: 'Visa Oro',
  type: 'credit' as const,
  currency: 'COP',
  openingBalance: 0,
};

describe('el cuerpo del movimiento importado', () => {
  const extracto = interpretarExtracto(
    'Fecha;Descripción;Importe\r\n2026-10-01;Mercado;-50.000\r\n2026-10-05;Nómina;3.500.000',
  );

  it('un cargo en cuenta corriente usa la clase gasto con salida', () => {
    const cuerpo = cuerpoDeMovimientoImportado(extracto.filas[0], cuentaCorriente, 0);
    expect(cuerpo).toEqual({
      date: '2026-10-01',
      kind: 2,
      effect: 2,
      flow: 2,
      amount: { amount: '50000', currency: 'COP' },
      links: { account: 'cta-1' },
      description: 'Mercado',
      idempotencyKey: cuerpo.idempotencyKey,
    });
    expect(cuerpo.idempotencyKey).toMatch(/^importar:/);
  });

  it('un cargo en tarjeta usa la clase compra de tarjeta y enlaza la tarjeta', () => {
    const cuerpo = cuerpoDeMovimientoImportado(extracto.filas[0], tarjeta, 1);
    expect(cuerpo.kind).toBe(20);
    expect(cuerpo.links).toEqual({ card: 'tar-1' });
  });

  it('un abono de tarjeta nunca se contabiliza como ingreso', () => {
    expect(() => cuerpoDeMovimientoImportado(extracto.filas[1], tarjeta, 1)).toThrow();
  });

  it('el mismo cargo en otra cuenta no es un duplicado', () => {
    const movimiento = {
      id: 'm',
      accountId: tarjeta.id,
      date: '2026-10-01',
      amount: -50000,
      category: 'Casa',
      description: 'Mercado',
      kind: 'expense' as const,
      status: 'confirmed' as const,
    };
    expect(clavesDelLibro([movimiento], cuentaCorriente.id).size).toBe(0);
    expect(clavesDelLibro([movimiento], tarjeta.id).size).toBe(1);
  });

  it('un ingreso en cuenta corriente usa la clase ingreso con entrada', () => {
    const cuerpo = cuerpoDeMovimientoImportado(extracto.filas[1], cuentaCorriente, 2);
    expect(cuerpo.kind).toBe(1);
    expect(cuerpo.effect).toBe(1);
    expect(cuerpo.flow).toBe(1);
    expect(cuerpo.amount).toEqual({ amount: '3500000', currency: 'COP' });
  });

  it('dos cargos iguales no se descartan cuando solo existe uno en el libro', () => {
    const fila = extracto.filas[0];
    const filas = [fila, { ...fila, id: 'otra' }];
    const claves = new Map([['2026-10-01|-50000|mercado', 1]]);
    const clasificacion = filasConOcurrencia(filas, claves, false, null);
    expect(clasificacion.map(({ duplicada }) => duplicada)).toEqual([true, false]);
    expect(clasificacion.map(({ ocurrencia }) => ocurrencia)).toEqual([0, 1]);
    expect(filasConOcurrencia(filas, claves, false, [fila.id])).toMatchObject([{ ocurrencia: 0, duplicada: false }]);
    expect(filasConOcurrencia(filas, claves, false, ['otra'])).toMatchObject([{ ocurrencia: 1, duplicada: false }]);
  });

  it('la llave de idempotencia depende de la fila: reimportar el mismo archivo no duplica', () => {
    const primera = cuerpoDeMovimientoImportado(extracto.filas[0], cuentaCorriente, 0);
    const segunda = cuerpoDeMovimientoImportado(extracto.filas[0], cuentaCorriente, 0);
    expect(segunda.idempotencyKey).toBe(primera.idempotencyKey);
  });
});
