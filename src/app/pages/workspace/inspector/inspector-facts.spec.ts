import { describe, expect, it } from 'vitest';
import type { Account, Movement, ViewData } from '@core/state';
import es from '@core/i18n/es';
import type { DeudaConPersona } from '@features/people';
import {
  hechosConDato,
  hechosDeCredito,
  hechosDeCuenta,
  hechosDeInversion,
  hechosDeMovimiento,
} from './inspector-facts';

const cuentas: Record<string, Account> = {
  ahorros: { id: 'ahorros', name: 'Ahorros', type: 'savings', currency: 'COP' } as Account,
  visa: { id: 'visa', name: 'Visa', type: 'credit', currency: 'COP' } as Account,
};

const t = (clave: string, params: Record<string, string | number> = {}) =>
  Object.entries(params).reduce(
    (texto, [nombre, valor]) => texto.replace(`{${nombre}}`, String(valor)),
    (es as Record<string, string>)[clave] ?? clave,
  );

const contexto = {
  t,
  money: (valor: number) => String(valor),
  number: (valor: number, decimales = 0) => `#${valor.toFixed(decimales)}`,
  accountName: (id: string) => cuentas[id]?.name,
  accountType: (id: string) => cuentas[id]?.type,
};

function movimiento(extra: Partial<Movement>): Movement {
  return {
    id: 'm',
    date: '2026-10-28',
    description: 'x',
    accountId: 'ahorros',
    category: '',
    kind: 'income',
    status: 'confirmed',
    amount: 2_000_000,
    ...extra,
  };
}

const hecho = (m: Movement, etiqueta: string) =>
  new Map(hechosDeMovimiento(m, contexto)).get(es[etiqueta as keyof typeof es] as string);

describe('hechosDeMovimiento', () => {
  it('un saldo inicial de ahorros dice Entrada, Confirmado, sin cuotas y sin recurrencia', () => {
    const saldo = movimiento({});
    expect(hecho(saldo, 'workspace.inspector.facts.nature')).toBe('Entrada');
    expect(hecho(saldo, 'workspace.inspector.facts.status')).toBe('Confirmado');
    expect(hecho(saldo, 'workspace.inspector.facts.installments')).toBe('—');
    expect(hecho(saldo, 'workspace.inspector.facts.recurrence')).toBe('—');
  });

  it('una compra con tarjeta es una Salida a una cuota y un gasto mensual muestra ✓ Mensual', () => {
    const compra = movimiento({ accountId: 'visa', kind: 'expense', amount: -50_000 });
    expect(hecho(compra, 'workspace.inspector.facts.nature')).toBe('Salida');
    expect(hecho(compra, 'workspace.inspector.facts.installments')).toBe('Una cuota');
    const arriendo = movimiento({ kind: 'expense', amount: -1_000, recurring: true, recurrence: 'monthly' });
    expect(hecho(arriendo, 'workspace.inspector.facts.recurrence')).toBe('✓ Mensual');
    expect(hecho(movimiento({ status: 'pending' }), 'workspace.inspector.facts.status')).toBe('Pendiente');
  });
});

describe('moneda original de un movimiento', () => {
  it('muestra la moneda real y no solo USD', () => {
    const compra = movimiento({ originalCurrency: 'EUR', originalAmount: 10, exchangeRate: 4500 });
    expect(hecho(compra, 'workspace.inspector.facts.originalCurrency')).toBe('EUR #10.00 · TRM #4500.00');
  });

  it('en moneda base muestra el código de la base', () => {
    expect(hecho(movimiento({ originalCurrency: 'COP' }), 'workspace.inspector.facts.originalCurrency')).toBe('COP');
  });
});

describe('hechosDeCuenta', () => {
  const etiquetas = (cuenta: Account) => hechosDeCuenta(cuenta, contexto).map(([etiqueta]) => etiqueta);
  const deTarjeta = ['cutoff', 'dueDate', 'limit'].map((c) => es[`workspace.inspector.facts.${c}` as keyof typeof es]);

  it('una cuenta débito en pesos no muestra corte, pago, límite ni tasa', () => {
    const vistas = etiquetas(cuentas['ahorros']);
    expect(vistas).not.toContain(es['workspace.inspector.facts.referenceRate']);
    deTarjeta.forEach((etiqueta) => expect(vistas).not.toContain(etiqueta));
  });

  it('una tarjeta muestra corte, pago y límite', () => {
    const tarjeta = { ...cuentas['visa'], cutDay: 15, dueDay: 30, limit: 1_000 } as Account;
    expect(new Map(hechosDeCuenta(tarjeta, contexto)).get(deTarjeta[0])).toBe('15');
    deTarjeta.forEach((etiqueta) => expect(etiquetas(tarjeta)).toContain(etiqueta));
  });
});

describe('tasa de referencia de una cuenta en dólares', () => {
  it('se formatea con el idioma de la sesión', () => {
    const dolares = { ...cuentas['visa'], currency: 'USD', exchangeRate: 4000 } as Account;
    const etiqueta = es['workspace.inspector.facts.referenceRate' as keyof typeof es] as string;
    expect(new Map(hechosDeCuenta(dolares, contexto)).get(etiqueta)).toBe('#4000.00');
  });
});

describe('hechosDeInversion', () => {
  const contextoConMoneda = {
    ...contexto,
    money: (valor: number, moneda = 'COP') => `${moneda} ${valor}`,
  };
  const inversion: ViewData['investments'][number] = {
    id: 'i1',
    name: 'ETF',
    type: 'Fondo',
    currency: 'USD',
    cost: 1000,
    value: 1200,
    netContributions: 900,
    units: 2.5,
    risk: 'Alto',
    institution: 'Broker',
    valuedAt: '2026-10-01',
    sinValoracion: false,
  };
  const hechos = (i: ViewData['investments'][number]) => new Map(hechosDeInversion(i, contextoConMoneda));

  it('muestra instrumento, riesgo, institución, unidades y montos en la moneda de la inversión', () => {
    const mapa = hechos(inversion);

    expect(mapa.get('Instrumento')).toBe('Fondo');
    expect(mapa.get('Riesgo')).toBe('Alto');
    expect(mapa.get('Institución')).toBe('Broker');
    expect(mapa.get('Unidades')).toBe('2.5');
    expect(mapa.get('Aportes netos')).toBe('USD 900');
    expect(mapa.get('Costo')).toBe('USD 1000');
    expect(mapa.get('Valor')).toBe('USD 1200');
    expect(mapa.get('Ganancia no realizada')).toBe('USD 200');
    expect(mapa.get('Última valorización')).toBe('2026-10-01');
  });

  it('sin valorización lo dice y no inventa ganancia', () => {
    const mapa = hechos({ ...inversion, value: 1000, valuedAt: undefined, sinValoracion: true });

    expect(mapa.get('Última valorización')).toBe('Sin valorización');
    expect(mapa.get('Ganancia no realizada')).toBe('USD 0');
  });

  it('sin institución ni riesgo muestra el marcador de sin dato', () => {
    const mapa = hechos({ ...inversion, institution: undefined, risk: undefined });

    expect(mapa.get('Institución')).toBe('—');
    expect(mapa.get('Riesgo')).toBe('—');
  });
});

describe('hechosConDato', () => {
  it('quita las filas sin valor o que no aplican y conserva el resto', () => {
    const hechos = [
      ['Cuenta', 'Ahorros'],
      ['Cuotas', '—'],
      ['Recurrencia', ''],
      ['Préstamo', 'No aplica'],
      ['Estado', 'Confirmado'],
    ] as const;
    expect(hechosConDato(hechos, ['No aplica'])).toEqual([
      ['Cuenta', 'Ahorros'],
      ['Estado', 'Confirmado'],
    ]);
  });

  it('en un movimiento sin cuotas, recurrencia ni préstamo quedan solo las filas con dato', () => {
    const etiquetas = hechosConDato(hechosDeMovimiento(movimiento({}), contexto), [
      t('workspace.inspector.facts.notApplicable'),
    ]).map(([etiqueta]) => etiqueta);
    expect(etiquetas).not.toContain(es['workspace.inspector.facts.installments']);
    expect(etiquetas).not.toContain(es['workspace.inspector.facts.recurrence']);
    expect(etiquetas).not.toContain(es['workspace.inspector.facts.loan']);
    expect(etiquetas).toContain(es['workspace.inspector.facts.account']);
  });

  it('la fecha sale en formato largo cuando el contexto sabe formatearla', () => {
    const largo = new Map(
      hechosDeMovimiento(movimiento({}), { ...contexto, fechaLarga: () => '28 de octubre de 2026' }),
    ).get(es['workspace.inspector.facts.date']);
    expect(largo).toBe('28 de octubre de 2026');
  });
});

describe('hechosDeCredito', () => {
  const deuda = {
    persona: 'Bancolombia',
    totalCuotas: 24,
    cuotaActual: 2,
    tasaMensual: 2,
    cuota: 52_867,
    pendiente: 950_000,
  } as DeudaConPersona;

  it('muestra entidad, plazo, cuota actual, tasa mensual y anual, cuota estimada y saldo', () => {
    const hechos = new Map(hechosDeCredito(deuda, { ...contexto, money: (valor: number) => `$${valor}` }));
    expect(hechos.get('Contraparte')).toBe('Bancolombia');
    expect(hechos.get('Plazo')).toBe('24 meses');
    expect(hechos.get('Cuota actual')).toBe('Cuota 2 de 24');
    expect(hechos.get('Tasa')).toBe('#2.00 % mensual (#26.82 % anual)');
    expect(hechos.get('Cuota estimada')).toBe('$52867');
    expect(hechos.get('Saldo pendiente')).toBe('$950000');
  });

  it('sin plazo ni tasa solo muestra contraparte y saldo', () => {
    const sinCondiciones = { ...deuda, totalCuotas: null, cuotaActual: null, tasaMensual: null, cuota: null };
    expect(hechosDeCredito(sinCondiciones, contexto).map(([etiqueta]) => etiqueta)).toEqual([
      'Contraparte',
      'Saldo pendiente',
    ]);
  });
});
