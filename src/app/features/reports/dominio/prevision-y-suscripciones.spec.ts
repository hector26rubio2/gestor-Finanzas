import type { Movement } from '@core/state';
import { detectarSuscripciones, pronosticarGasto } from './prevision-y-suscripciones';

function gasto(date: string, extra: Partial<Movement> = {}): Movement {
  return {
    id: date,
    date,
    description: 'Video mensual',
    accountId: 'cuenta',
    category: 'Ocio',
    amount: -15000,
    kind: 'expense',
    status: 'confirmed',
    ...extra,
  };
}

describe('pronosticarGasto', () => {
  const hoy = '2028-02-15';
  const rango = { start: '2028-02-01', end: hoy };

  it('extrapola gasto económico neto en el mes actual bisiesto y no mezcla caja ni pendientes', () => {
    expect(
      pronosticarGasto(
        [
          gasto('2028-02-03'),
          gasto('2028-02-08'),
          gasto(hoy),
          gasto(hoy, { amount: 3000 }), // Reverso parcial del gasto.
          gasto(hoy, { amount: -900000, effect: 'neutral', kind: 'payment' }),
          gasto(hoy, { amount: -500, movementSubtype: 'transfer' }),
          gasto(hoy, { status: 'pending', amount: -500000 }),
          gasto('2028-02-17'),
          gasto('2028-01-28'),
          gasto('2028-02-05', { kind: 'income', amount: 100000 }),
        ],
        rango,
        hoy,
        true,
      ),
    ).toEqual({
      estado: 'lista',
      registrado: 42000,
      estimado: 81200,
      transcurridos: 15,
      diasDelMes: 29,
    });
  });

  it('no inventa una cifra cuando la cobertura no se confirmó', () => {
    expect(pronosticarGasto([gasto(hoy)], rango, hoy, false)).toEqual({ estado: 'partial' });
  });

  it('no presume pronóstico para un rango de varios meses o distinto de hoy', () => {
    expect(pronosticarGasto([], { ...rango, start: '2028-01-01' }, hoy, true)).toEqual({
      estado: 'currentMonthOnly',
    });
    expect(pronosticarGasto([], { ...rango, end: '2028-02-14' }, hoy, true)).toEqual({
      estado: 'currentMonthOnly',
    });
  });

  it('requiere siete días transcurridos y tres días distintos con gasto', () => {
    const temprano = '2028-02-06';
    expect(
      pronosticarGasto(
        [gasto('2028-02-01'), gasto('2028-02-02'), gasto(temprano)],
        { ...rango, end: temprano },
        temprano,
        true,
      ),
    ).toEqual({ estado: 'insufficient' });
    expect(pronosticarGasto([gasto(hoy), gasto(hoy), gasto(hoy)], rango, hoy, true)).toEqual({
      estado: 'insufficient',
    });
  });

  it('no extrapola al último día', () => {
    expect(pronosticarGasto([], { ...rango, end: '2028-02-29' }, '2028-02-29', true)).toEqual({
      estado: 'closed',
    });
  });
});

describe('detectarSuscripciones', () => {
  const rango = { start: '2026-10-01', end: '2026-12-25' };
  const regular = [gasto('2026-10-06'), gasto('2026-11-06'), gasto('2026-12-06', { description: ' VIDEO   mensual ' })];

  it('separa un vínculo real de una candidata mensual; nunca escribe ni modifica movimientos', () => {
    const movimientos = Object.freeze([
      ...regular,
      Object.freeze(gasto('2026-11-14', { recurrenceId: 'recurrente-1', description: 'Telefonía' })),
    ]);
    const resultado = detectarSuscripciones(movimientos, rango);
    expect(resultado.confirmadas).toEqual([
      {
        clave: 'recurrente-1',
        descripcion: 'Telefonía',
        observaciones: 1,
        ultimaFecha: '2026-11-14',
        ultimoMovimientoId: '2026-11-14',
      },
    ]);
    expect(resultado.candidatas).toEqual([
      {
        clave: '["video mensual","cuenta","Ocio",""]',
        descripcion: 'VIDEO   mensual',
        observaciones: 3,
        ultimaFecha: '2026-12-06',
        ultimoMovimientoId: '2026-12-06',
      },
    ]);
  });

  it('no confunde días repetidos, meses ausentes, otra moneda o cuenta, ni variaciones grandes', () => {
    expect(detectarSuscripciones([...regular, gasto('2026-11-08')], rango).candidatas).toEqual([]);
    expect(detectarSuscripciones([regular[0], regular[2], gasto('2026-12-22')], rango).candidatas).toEqual([]);
    expect(
      detectarSuscripciones([regular[0], regular[1], { ...regular[2], originalCurrency: 'USD' }], rango).candidatas,
    ).toEqual([]);
    expect(
      detectarSuscripciones([regular[0], regular[1], { ...regular[2], accountId: 'otra' }], rango).candidatas,
    ).toEqual([]);
    expect(
      detectarSuscripciones([regular[0], regular[1], { ...regular[2], amount: -30000 }], rango).candidatas,
    ).toEqual([]);
  });

  it('no agrupa descripciones genéricas, cuentas vacías o categorías distintas con el mismo nombre', () => {
    expect(detectarSuscripciones(regular, rango, { descripcionGenerica: 'video mensual' }).candidatas).toEqual([]);
    expect(
      detectarSuscripciones(
        regular.map((m) => ({ ...m, accountId: '' })),
        rango,
      ).candidatas,
    ).toEqual([]);
    expect(
      detectarSuscripciones(regular, rango, { categoriaDe: (m) => (m.date === regular[1].date ? 'otra' : 'ocio') })
        .candidatas,
    ).toEqual([]);
  });

  it('valora pagos en moneda original sin mezclar la subida de la tasa de cambio con la del importe', () => {
    const series = regular.map((m, i) => ({
      ...m,
      amount: -10000 * (i + 1),
      originalCurrency: 'USD',
      originalAmount: -10,
    }));
    expect(detectarSuscripciones(series, rango).candidatas).toHaveLength(1);
  });

  it('no toma pagos pendientes, anulados, reversos, aportes ni observaciones fuera del rango como evidencia', () => {
    const alternativas: Partial<Movement>[] = [
      { status: 'pending' },
      { anulado: true },
      { amount: 15000 },
      { effect: 'neutral', kind: 'payment' },
      { date: '2026-12-30' },
    ];
    for (const extra of alternativas) {
      expect(
        detectarSuscripciones([regular[0], regular[1], { ...regular[2], ...extra }], rango).candidatas,
      ).toHaveLength(0);
    }
  });
});
