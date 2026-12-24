import { describe, expect, it } from 'vitest';
import type { ApiObligation } from '@core/api/obligations.api';
import type { ApiProjectedOccurrence, ApiRecurrence } from '@core/api/recurrences.api';
import { compromisosDelDia, derivarCompromisos, proximos, type EntradaDeCompromisos } from './derivar-compromisos';

const visa = { id: 'visa', name: 'Visa Oro', currency: 'DOP', cutDay: 15, dueDay: 5 };
const mensual = { id: 'mc', name: 'Mastercard', currency: 'USD', cutDay: 31, dueDay: 31 };

function obligacion(cambios: Partial<ApiObligation> = {}): ApiObligation {
  return {
    id: 'ob1',
    counterparty: { id: 'p1', name: 'Juan' },
    direction: 2,
    currency: 'DOP',
    openedOn: '2026-01-15',
    dueOn: null,
    description: null,
    status: 1,
    totalOutstanding: { amount: '3000', currency: 'DOP' },
    entries: [{ type: 1, date: '2026-01-15', principalDelta: { amount: '3000', currency: 'DOP' } }],
    terms: { product: 1, monthlyRate: 0, termMonths: 3, cardMode: null },
    interestPolicies: [],
    ...cambios,
  };
}

function ocurrencia(fecha: string, monto = '500'): ApiProjectedOccurrence {
  return {
    recurrence: { id: 'r1', name: 'Netflix' },
    occurrence: fecha,
    amount: { amount: monto, currency: 'DOP' },
    kind: 1,
  };
}

function recurrente(materializadas: string[]): ApiRecurrence {
  return {
    id: 'r1',
    name: 'Netflix',
    kind: 1,
    movementTemplate: null,
    amount: { amount: '500', currency: 'DOP' },
    target: {},
    sourceAccount: 'visa',
    destinationAccount: null,
    schedule: { frequency: 3, interval: 1, start: '2026-01-01', end: null, dayOfMonth: 20, dayOfWeek: null },
    isActive: true,
    nextOccurrence: null,
    materializedOccurrences: materializadas,
    createdAt: '2026-01-01',
  };
}

function entrada(cambios: Partial<EntradaDeCompromisos> = {}): EntradaDeCompromisos {
  return {
    desde: '2026-12-01',
    hasta: '2026-12-31',
    hoy: '2026-12-10',
    tarjetas: [],
    deudaDeTarjeta: () => 0,
    ocurrencias: [],
    recurrentes: [],
    obligaciones: [],
    ...cambios,
  };
}

describe('derivarCompromisos', () => {
  it('una obligación cuyo desembolso se reversó no proyecta cuotas', () => {
    const reversada = obligacion({
      openedOn: '2026-11-15',
      totalOutstanding: { amount: '0', currency: 'DOP' },
      entries: [
        {
          id: 'e1',
          type: 1,
          date: '2026-11-15',
          principalDelta: { amount: '3000', currency: 'DOP' },
          reversedBy: 'e2',
        },
        {
          id: 'e2',
          type: 6,
          date: '2026-11-16',
          principalDelta: { amount: '-3000', currency: 'DOP' },
          reversalOf: 'e1',
        },
      ],
    });
    expect(derivarCompromisos(entrada({ obligaciones: [reversada] }))).toEqual([]);
  });

  it('una obligación abierta con saldo cero queda pagada', () => {
    const sinSaldo = obligacion({ openedOn: '2026-11-15', totalOutstanding: { amount: '0', currency: 'DOP' } });
    expect(derivarCompromisos(entrada({ obligaciones: [sinSaldo] })).map((c) => c.estado)).toEqual(['pagado']);
  });

  it('da corte sin monto y pago con la deuda de la tarjeta', () => {
    const lista = derivarCompromisos(entrada({ tarjetas: [visa], deudaDeTarjeta: () => 1200, hoy: '2026-12-01' }));

    const corte = lista.find((c) => c.tipo === 'corte-tarjeta');
    const pago = lista.find((c) => c.tipo === 'pago-tarjeta');
    expect(corte).toMatchObject({
      fecha: '2026-12-15',
      titulo: 'Visa Oro',
      monto: null,
      cuentaId: 'visa',
      estado: 'programado',
    });
    expect(pago).toMatchObject({ fecha: '2026-12-05', monto: 1200, moneda: 'DOP', origenId: 'visa' });
  });

  it('el pago sin deuda no lleva monto', () => {
    const pago = derivarCompromisos(entrada({ tarjetas: [visa] })).find((c) => c.tipo === 'pago-tarjeta');

    expect(pago?.monto).toBeNull();
  });

  it.each([0, 10])('no deduce el pago de un extracto anterior de una deuda actual de %i', (deuda) => {
    const lista = derivarCompromisos(entrada({ tarjetas: [visa], deudaDeTarjeta: () => deuda }));
    expect(lista.find((c) => c.tipo === 'pago-tarjeta')).toMatchObject({ monto: null, estado: 'sin-confirmar' });
    expect(proximos(lista, '2026-12-10', 10).some((c) => c.tipo === 'pago-tarjeta')).toBe(false);
  });

  it('una ocurrencia registrada prevalece sobre la misma ocurrencia proyectada', () => {
    const fecha = '2026-12-03';
    const lista = derivarCompromisos(entrada({ ocurrencias: [ocurrencia(fecha)], recurrentes: [recurrente([fecha])] }));
    expect(lista).toMatchObject([{ fecha, estado: 'pagado', monto: 500 }]);
  });

  it('el pago de hoy con deuda queda pendiente', () => {
    const lista = derivarCompromisos(entrada({ tarjetas: [visa], deudaDeTarjeta: () => 10, hoy: '2026-12-05' }));

    expect(lista.find((c) => c.tipo === 'pago-tarjeta')?.estado).toBe('pendiente');
  });

  it('una tarjeta con día 31 cae el 28 en febrero', () => {
    const lista = derivarCompromisos(
      entrada({ tarjetas: [mensual], desde: '2027-02-01', hasta: '2027-02-28', hoy: '2027-01-10' }),
    );

    expect(lista.map((c) => [c.tipo, c.fecha])).toEqual([
      ['pago-tarjeta', '2027-02-28'],
      ['corte-tarjeta', '2027-02-28'],
    ]);
  });

  it('un rango que cruza de año repite las fechas de cada mes', () => {
    const lista = derivarCompromisos(
      entrada({ tarjetas: [visa], desde: '2026-12-10', hasta: '2027-01-10', hoy: '2026-12-01' }),
    );

    expect(lista.map((c) => c.fecha)).toEqual(['2026-12-15', '2027-01-05']);
  });

  it('las cuotas de una obligación salen mes a mes con la cuota fija', () => {
    const lista = derivarCompromisos(
      entrada({ obligaciones: [obligacion()], desde: '2026-01-01', hasta: '2026-12-31', hoy: '2026-01-20' }),
    );

    expect(lista.map((c) => [c.fecha, c.monto, c.estado])).toEqual([
      ['2026-02-15', 1000, 'programado'],
      ['2026-03-15', 1000, 'programado'],
      ['2026-04-15', 1000, 'programado'],
    ]);
    expect(lista[0]).toMatchObject({ tipo: 'cuota-obligacion', titulo: 'Juan', origenId: 'ob1', moneda: 'DOP' });
  });

  it('la cuota del último mes se incluye y no hay más después', () => {
    const abril = derivarCompromisos(
      entrada({ obligaciones: [obligacion()], desde: '2026-04-01', hasta: '2026-04-30', hoy: '2026-04-01' }),
    );
    const mayo = derivarCompromisos(
      entrada({ obligaciones: [obligacion()], desde: '2026-05-01', hasta: '2026-12-31', hoy: '2026-04-01' }),
    );

    expect(abril.map((c) => c.fecha)).toEqual(['2026-04-15']);
    expect(mayo).toEqual([]);
  });

  it('las cuotas ya abonadas quedan pagadas y la primera sin abonar vencida', () => {
    const abono = { type: 4, date: '2026-02-15', principalDelta: { amount: '-1000', currency: 'DOP' } };
    const conAbono = obligacion({ entries: [...(obligacion().entries ?? []), abono] });

    const lista = derivarCompromisos(
      entrada({ obligaciones: [conAbono], desde: '2026-01-01', hasta: '2026-12-31', hoy: '2026-03-20' }),
    );

    expect(lista.map((c) => c.estado)).toEqual(['pagado', 'vencido', 'programado']);
  });

  it('distingue préstamos de la misma entidad y no vuelve a poner una cuota abonada entre los próximos', () => {
    const pago = { type: 4, date: '2026-02-21', principalDelta: { amount: '-1000', currency: 'DOP' }, movement: 'p1' };
    const credito = obligacion({ description: 'Compra de cartera', entries: [...(obligacion().entries ?? []), pago] });
    const otro = obligacion({ id: 'ob2', description: 'Libre inversión' });
    const lista = derivarCompromisos(
      entrada({
        obligaciones: [credito, otro],
        desde: '2026-02-01',
        hasta: '2026-02-28',
        hoy: '2026-02-25',
      }),
    );
    expect(lista.find((item) => item.titulo === 'Compra de cartera')).toMatchObject({
      estado: 'pagado',
      pagoQueCompleto: { movimientoId: 'p1' },
    });
    expect(proximos(lista, '2026-02-25', 10).map((item) => item.titulo)).toEqual(['Libre inversión']);
  });

  it('una obligación pagada no deja nada pendiente', () => {
    const pagada = obligacion({ status: 2, totalOutstanding: { amount: '0', currency: 'DOP' } });

    const lista = derivarCompromisos(
      entrada({ obligaciones: [pagada], desde: '2026-01-01', hasta: '2026-12-31', hoy: '2026-02-01' }),
    );

    expect(lista.every((c) => c.estado === 'pagado')).toBe(true);
  });

  it('una obligación sin cuotas usa su fecha de vencimiento y lo pendiente', () => {
    const simple = obligacion({
      terms: null,
      dueOn: '2026-12-20',
      totalOutstanding: { amount: '800', currency: 'DOP' },
    });

    const lista = derivarCompromisos(entrada({ obligaciones: [simple] }));

    expect(lista).toMatchObject([{ tipo: 'cuota-obligacion', fecha: '2026-12-20', monto: 800, estado: 'programado' }]);
  });

  it('una ocurrencia proyectada sale según su fecha', () => {
    const lista = derivarCompromisos(
      entrada({
        ocurrencias: [ocurrencia('2026-12-05'), ocurrencia('2026-12-10'), ocurrencia('2026-12-20')],
        recurrentes: [recurrente([])],
      }),
    );

    expect(lista.map((c) => c.estado)).toEqual(['vencido', 'pendiente', 'programado']);
    expect(lista[0]).toMatchObject({
      tipo: 'recurrente',
      titulo: 'Netflix',
      monto: 500,
      cuentaId: 'visa',
      origenId: 'r1',
    });
  });

  it('un recurrente simple toma la cuenta o la tarjeta de su destino', () => {
    const cuentaDe = (target: ApiRecurrence['target']) =>
      derivarCompromisos(entrada({ recurrentes: [{ ...recurrente(['2026-12-03']), sourceAccount: null, target }] }))[0]
        .cuentaId;
    expect(cuentaDe({ account: 'ahorros', card: null })).toBe('ahorros');
    expect(cuentaDe({ account: null, card: 'visa' })).toBe('visa');
    expect(cuentaDe({})).toBeNull();
  });

  it('un recurrente ya materializado queda pagado', () => {
    const lista = derivarCompromisos(entrada({ recurrentes: [recurrente(['2026-12-03', '2027-01-03'])] }));

    expect(lista).toMatchObject([{ tipo: 'recurrente', fecha: '2026-12-03', estado: 'pagado', monto: 500 }]);
  });

  it('ordena por fecha y dentro del día los vencidos primero', () => {
    const lista = derivarCompromisos(
      entrada({
        tarjetas: [visa],
        deudaDeTarjeta: () => 50,
        hoy: '2026-12-15',
        ocurrencias: [ocurrencia('2026-12-15')],
        obligaciones: [obligacion({ terms: null, dueOn: '2026-12-05' })],
      }),
    );

    expect(lista.map((c) => [c.fecha, c.estado])).toEqual([
      ['2026-12-05', 'vencido'],
      ['2026-12-05', 'sin-confirmar'],
      ['2026-12-15', 'pendiente'],
      ['2026-12-15', 'programado'],
    ]);
  });
});

describe('compromisosDelDia y proximos', () => {
  const lista = derivarCompromisos(
    entrada({ tarjetas: [visa], deudaDeTarjeta: () => 50, ocurrencias: [ocurrencia('2026-12-30')], hoy: '2026-12-10' }),
  );

  it('compromisosDelDia filtra por fecha', () => {
    expect(compromisosDelDia(lista, '2026-12-15').map((c) => c.tipo)).toEqual(['corte-tarjeta']);
    expect(compromisosDelDia(lista, '2026-12-16')).toEqual([]);
  });

  it('proximos da vencidos más los de la ventana y deja los pagados fuera', () => {
    const ventana = proximos(lista, '2026-12-10', 14);

    expect(ventana.map((c) => [c.fecha, c.tipo])).toEqual([['2026-12-15', 'corte-tarjeta']]);
    expect(proximos(lista, '2026-12-10', 30).map((c) => c.fecha)).toContain('2026-12-30');
  });

  it('proximos deja solo el vencido más antiguo de cada obligación', () => {
    const cuotas = derivarCompromisos(
      entrada({ obligaciones: [obligacion()], desde: '2026-01-01', hasta: '2026-12-31', hoy: '2026-04-20' }),
    );

    expect(proximos(cuotas, '2026-04-20', 14).map((c) => [c.fecha, c.estado])).toEqual([['2026-02-15', 'vencido']]);
  });

  it('proximos junta los vencidos de una obligación en uno con la cantidad y la suma', () => {
    const cuotas = derivarCompromisos(
      entrada({ obligaciones: [obligacion()], desde: '2026-01-01', hasta: '2026-12-31', hoy: '2026-04-20' }),
    );

    const [unico] = proximos(cuotas, '2026-04-20', 14);

    expect(unico).toMatchObject({ fecha: '2026-02-15', estado: 'vencido', cantidad: 3, monto: 3000 });
  });

  it('proximos pone los vencidos antes que los próximos', () => {
    const lista = derivarCompromisos(
      entrada({ hoy: '2026-12-10', ocurrencias: [ocurrencia('2026-12-05'), ocurrencia('2026-12-12')] }),
    );
    const otra = derivarCompromisos(entrada({ tarjetas: [visa], hoy: '2026-12-10' }));

    expect(proximos([...otra, ...lista], '2026-12-10', 14).map((c) => c.estado)).toEqual([
      'vencido',
      'programado',
      'programado',
    ]);
  });
});

describe('cuota de una obligación sin asientos de desembolso', () => {
  it('usa lo pendiente como capital para dar un monto', () => {
    const sinAsientos = obligacion({ entries: [], totalOutstanding: { amount: '3000', currency: 'DOP' } });

    const lista = derivarCompromisos(
      entrada({ obligaciones: [sinAsientos], desde: '2026-02-01', hasta: '2026-02-28', hoy: '2026-01-20' }),
    );

    expect(lista[0].monto).toBe(1000);
  });
});
