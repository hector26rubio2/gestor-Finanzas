import { describe, expect, it } from 'vitest';
import type { Plan } from './borrador';
import { relacionarVistaPrevia } from './tabla-del-lote';

const registro = (coleccion: string, ref: string, etiqueta: string, estado = 'nuevo') => ({
  coleccion,
  ref,
  etiqueta,
  estado,
});
const plan = (...registros: Plan['registros']): Plan => ({
  puedeConfirmar: true,
  aplicadoAntes: null,
  truncado: false,
  totales: { nuevos: registros.length },
  registros,
  errores: [],
  detalles: [],
  grafo: { nodos: [], enlaces: [] },
});
const banco = { ref: 'banco', name: 'Banco Sol', kind: 'Institution' };
const cdt = { ref: 'cdt', name: 'CDT Sol', currency: 'COP', institution: 'Banco Sol' };

describe('Referencias verificables de la vista previa', () => {
  it('no convierte un nombre de institución en un vínculo persistente', () => {
    const p = plan(registro('people', 'banco', 'Banco Sol'), registro('investments', 'cdt', 'CDT Sol'));
    p.grafo.nodos.push({
      ref: 'people:banco',
      tipo: 'entity',
      etiqueta: 'Banco Sol',
      saldoHoy: null,
      saldoDespues: null,
      moneda: '',
      entra: '0',
      sale: '0',
    });
    const vista = relacionarVistaPrevia({ people: [banco], investments: [cdt] }, p);
    expect(vista.grafo?.enlaces).toHaveLength(0);
    expect(vista.porRef.get('investments:cdt')?.vinculo).toContain('sin vínculo');
  });
  it('muestra la referencia explícita de la entidad, sin simular una transferencia', () => {
    const p = plan(registro('people', 'banco', 'Banco Sol'), registro('investments', 'cdt', 'CDT Sol'));
    p.grafo.nodos.push({
      ref: 'people:banco',
      tipo: 'entity',
      etiqueta: 'Banco Sol',
      saldoHoy: null,
      saldoDespues: null,
      moneda: '',
      entra: '0',
      sale: '0',
    });
    const vista = relacionarVistaPrevia({ people: [banco], investments: [{ ...cdt, institutionRef: 'banco' }] }, p);
    expect(vista.grafo?.enlaces).toEqual([
      { desde: 'people:banco', hacia: 'investments:cdt', tipo: 'entidad de la inversión', monto: '', moneda: '' },
    ]);
    expect(vista.porRef.get('investments:cdt')?.origen?.ref).toBe('people:banco');
  });
  it('indexa la moneda de operaciones y la contraparte del movimiento por su préstamo', () => {
    const p = plan(
      registro('people', 'ana', 'Ana'),
      registro('obligations', 'deuda', 'Préstamo de Ana'),
      registro('movements', 'pago', 'Abono'),
      registro('investments', 'cdt', 'CDT Sol'),
      registro('investments.operations', 'aporte', 'Aporte'),
    );
    const vista = relacionarVistaPrevia(
      {
        obligations: [{ ref: 'deuda', counterpartyRef: 'ana', currency: 'COP', principal: '200' }],
        movements: [{ ref: 'pago', obligationRef: 'deuda', kind: 'LoanRepayment', currency: 'COP', amount: '30' }],
        investments: [
          {
            ...cdt,
            currency: 'USD',
            operations: [{ ref: 'aporte', type: 'Contribution', date: '2026-09-01', amount: '10' }],
          },
        ],
      },
      p,
    );
    expect(vista.porRef.get('movements:pago')?.personas).toContain('people:ana');
    expect(vista.porRef.get('investments.operations:aporte')?.moneda).toBe('USD');
  });
  it('enlaza los dos lados de un traslado con importes decimales equivalentes', () => {
    const p = plan(
      registro('accounts', 'a', 'Ahorros'),
      registro('accounts', 'b', 'Efectivo'),
      registro('movements', 'sale', 'Traslado'),
      registro('movements', 'entra', 'Traslado'),
    );
    const vista = relacionarVistaPrevia(
      {
        movements: [
          { ref: 'sale', kind: 'TransferOut', accountRef: 'a', operationRef: 'tx', currency: 'COP', amount: '100.0' },
          { ref: 'entra', kind: 'TransferIn', accountRef: 'b', operationRef: 'tx', currency: 'COP', amount: '100.00' },
        ],
      },
      p,
    );
    expect(vista.porRef.get('movements:sale')?.destino?.ref).toBe('accounts:b');
    expect(vista.porRef.get('movements:entra')?.origen?.ref).toBe('accounts:a');
  });
});

it('reconcilia el CDT sin confundir la entidad, las operaciones y el corte', () => {
  const p = plan(
    registro('investments', 'cdt', 'CDT Sol'),
    registro('investments.operations', 'aporte', 'Aporte'),
    registro('investments.operations', 'retiro', 'Retiro'),
    registro('investments.operations', 'no-visible', 'No visible', 'sinPermiso'),
    registro('investments.valuations', 'corte', 'Corte'),
  );
  p.grafo.nodos.push({
    ref: 'accounts:a',
    tipo: 'account',
    etiqueta: 'Ahorros',
    saldoHoy: '0',
    saldoDespues: '0',
    moneda: 'COP',
    entra: '0',
    sale: '0',
  });
  const vista = relacionarVistaPrevia(
    {
      investments: [
        {
          ...cdt,
          operations: [
            { ref: 'aporte', type: 'Contribution', accountRef: 'a', date: '2026-09-01', amount: '1600000' },
            { ref: 'retiro', type: 'Withdrawal', accountRef: 'a', date: '2026-09-10', amount: '200000' },
            { ref: 'no-visible', type: 'Contribution', accountRef: 'a', date: '2026-09-11', amount: '10000' },
          ],
          valuations: [{ ref: 'corte', date: '2026-09-30', value: '1419500' }],
        },
      ],
    },
    p,
  );
  const inversion = vista.inversiones.get('investments:cdt');
  expect(inversion?.movimientos.map((m) => [m.ref, m.sentido])).toEqual([
    ['aporte', 'entra'],
    ['retiro', 'sale'],
  ]);
  expect(inversion?.aportes).toBe('1600000');
  expect(inversion?.retiros).toBe('200000');
  expect(inversion?.ultimoCorte).toEqual({ fecha: '2026-09-30', valor: '1419500' });
  expect(vista.grafo?.enlaces.map((e) => [e.desde, e.hacia, e.monto])).toEqual([
    ['accounts:a', 'investments:cdt', '1600000'],
    ['investments:cdt', 'accounts:a', '200000'],
    ['investments.valuations:corte', 'investments:cdt', ''],
  ]);
});

describe('Contexto de los registros que no mueven dinero', () => {
  const nodo = (ref: string, tipo: string, etiqueta: string) => ({
    ref,
    tipo,
    etiqueta,
    saldoHoy: null,
    saldoDespues: null,
    moneda: '',
    entra: '0',
    sale: '0',
  });

  it('conserva el límite en cero, la categoría y una relación no monetaria del presupuesto', () => {
    const p = plan(registro('categories', 'comida', 'Comida'), registro('budgets', 'p', 'Presupuesto Comida'));
    p.grafo.nodos.push(nodo('categories:comida', 'category', 'Comida'));
    const vista = relacionarVistaPrevia(
      { budgets: [{ ref: 'p', categoryRef: 'comida', monthlyLimit: 0, currency: 'COP' }] },
      p,
    );
    expect(vista.porRef.get('budgets:p')).toMatchObject({
      monto: 'COP 0',
      datos: [{ etiqueta: 'Límite mensual', valor: 'COP 0' }],
      relaciones: [{ etiqueta: 'Categoría', extremo: { ref: 'categories:comida', etiqueta: 'Comida' } }],
    });
    expect(vista.grafo?.enlaces).toEqual([
      { desde: 'budgets:p', hacia: 'categories:comida', tipo: 'Categoría', monto: '', moneda: '' },
    ]);
  });

  it('explica la frecuencia, el importe, la cuenta y la categoría de una recurrencia sin proyectar pagos', () => {
    const p = plan(
      registro('accounts', 'a', 'Ahorros'),
      registro('categories', 'hogar', 'Hogar'),
      registro('recurrences', 'r', 'Arriendo'),
    );
    p.grafo.nodos.push(nodo('accounts:a', 'account', 'Ahorros'), nodo('categories:hogar', 'category', 'Hogar'));
    const vista = relacionarVistaPrevia(
      {
        recurrences: [
          {
            ref: 'r',
            kind: 'Expense',
            currency: 'COP',
            amount: '1450000',
            accountRef: 'a',
            categoryRef: 'hogar',
            frequency: 'Monthly',
            interval: 2,
            start: '2026-09-02',
          },
        ],
      },
      p,
    );
    expect(vista.porRef.get('recurrences:r')).toMatchObject({
      monto: 'COP 1.450.000',
      vinculo: 'Frecuencia: Cada 2 meses',
      relaciones: [
        { etiqueta: 'Cuenta', extremo: { ref: 'accounts:a' } },
        { etiqueta: 'Categoría', extremo: { ref: 'categories:hogar' } },
      ],
    });
    expect(vista.porRef.get('recurrences:r')?.datos).toContainEqual({ etiqueta: 'Frecuencia', valor: 'Cada 2 meses' });
    expect(vista.grafo?.enlaces.map((e) => [e.hacia, e.monto])).toEqual([
      ['accounts:a', ''],
      ['categories:hogar', ''],
    ]);
    expect(vista.grafo?.nodos.find((n) => n.ref === 'recurrences:r')?.sale).toBe('0');
  });

  it('vincula una valorización con su inversión, hereda su moneda y no expone filas sin permiso', () => {
    const p = plan(
      registro('investments', 'cdt', 'CDT Sol'),
      registro('investments.valuations', 'corte', 'Corte'),
      registro('investments.valuations', 'no-visible', 'No visible', 'sinPermiso'),
    );
    const vista = relacionarVistaPrevia(
      {
        investments: [
          {
            ...cdt,
            currency: 'USD',
            valuations: [
              { ref: 'corte', date: '2026-09-30', value: '450', source: 'Statement' },
              { ref: 'no-visible', date: '2026-12-30', value: '890', source: 'Manual' },
            ],
          },
        ],
      },
      p,
    );
    expect(vista.porRef.get('investments.valuations:corte')).toMatchObject({
      concepto: 'Valorización del 2026-09-30',
      moneda: 'USD',
      monto: 'USD 450',
      relaciones: [{ etiqueta: 'Inversión', extremo: { ref: 'investments:cdt' } }],
    });
    expect(vista.porRef.get('investments.valuations:corte')?.datos).toContainEqual({
      etiqueta: 'Fuente',
      valor: 'Extracto',
    });
    expect(vista.grafo?.enlaces).toEqual([
      { desde: 'investments.valuations:corte', hacia: 'investments:cdt', tipo: 'Inversión', monto: '', moneda: '' },
    ]);
    expect(vista.grafo?.nodos.some((n) => n.ref.includes('no-visible'))).toBe(false);
    expect(vista.porRef.get('investments.valuations:no-visible')?.monto).toBe('');
    expect(vista.inversiones.get('investments:cdt')?.ultimoCorte).toEqual({ fecha: '2026-09-30', valor: '450' });
  });
});

describe('compra de cartera histórica en la vista previa', () => {
  const cargo = {
    ref: 'cargo',
    kind: 'CardBalanceTransfer',
    effect: 'Neutral',
    flow: 'Outflow',
    cardRef: 'destino',
    operationRef: 'op',
    date: '2026-01-02',
    currency: 'USD',
    amount: '150',
    sourceOutstanding: '1000000',
  };
  const pago = {
    ref: 'pago',
    kind: 'CardPayment',
    effect: 'Neutral',
    flow: 'Inflow',
    cardRef: 'origen',
    operationRef: 'op',
    date: '2026-01-02',
    currency: 'COP',
    amount: '600000',
  };
  it('presenta la misma relación financiera en ambas patas con monedas nativas distintas', () => {
    const p = plan(
      registro('cards', 'destino', 'Visa USD'),
      registro('cards', 'origen', 'MC COP'),
      registro('movements', 'cargo', 'Cargo'),
      registro('movements', 'pago', 'Pago'),
    );
    const vista = relacionarVistaPrevia({ movements: [cargo, pago] }, p);
    const filaCargo = vista.porRef.get('movements:cargo')!;
    expect(filaCargo).toMatchObject({
      tipo: 'Compra de cartera',
      moneda: 'USD',
      origen: { ref: 'cards:destino' },
      destino: { ref: 'cards:origen' },
      vinculo: 'Compra de cartera vinculada',
    });
    expect(filaCargo.datos).toContainEqual({ etiqueta: 'Saldo de origen al corte', valor: 'COP 1000000' });
    expect(vista.porRef.get('movements:pago')).toMatchObject({
      moneda: 'COP',
      origen: { ref: 'cards:destino' },
      destino: { ref: 'cards:origen' },
    });
    expect(vista.grafo?.enlaces).toHaveLength(0); // El flujo monetario lo calcula el backend.
  });
  it('identifica deuda de origen y muestra su saldo nativo sin contabilizar un gasto', () => {
    const p = plan(
      registro('cards', 'destino', 'Visa USD'),
      registro('obligations', 'deuda', 'Préstamo'),
      registro('movements', 'cargo', 'Cargo'),
      registro('movements', 'pago', 'Pago'),
    );
    const pagoBase = { ...pago, cardRef: undefined };
    const vista = relacionarVistaPrevia(
      {
        movements: [
          { ...cargo, sourcePrincipal: '900000', sourceInterest: '100000' },
          { ...pagoBase, kind: 'LoanRepayment', flow: 'None', obligationRef: 'deuda' },
        ],
      },
      p,
    );
    expect(vista.porRef.get('movements:cargo')).toMatchObject({
      destino: { ref: 'obligations:deuda' },
      datos: expect.arrayContaining([
        { etiqueta: 'Capital de origen al corte', valor: 'COP 900000' },
        { etiqueta: 'Interés de origen al corte', valor: 'COP 100000' },
      ]),
    });
    expect(vista.porRef.get('movements:pago')?.origen?.ref).toBe('cards:destino');
  });
  it('no inventa contrapartida ni gasto si el backend rechaza una pata o no da acceso', () => {
    const p = plan(
      registro('cards', 'destino', 'Visa USD'),
      registro('cards', 'origen', 'MC COP'),
      registro('movements', 'cargo', 'Cargo'),
      registro('movements', 'pago', 'Pago', 'sinPermiso'),
    );
    const vista = relacionarVistaPrevia({ movements: [cargo, pago] }, p);
    expect(vista.porRef.get('movements:cargo')).toMatchObject({
      tipo: 'Compra de cartera',
      destino: undefined,
      vinculo: 'Compra de cartera sin pareja validada',
    });
    expect(vista.porRef.get('movements:pago')?.origen).toBeUndefined();
  });
});
