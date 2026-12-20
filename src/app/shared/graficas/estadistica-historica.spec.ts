import { describe, expect, it } from 'vitest';
import { regresionHistorica, resumirDispersion } from './estadistica-historica';

describe('dispersión histórica', () => {
  it('distingue denominadores n y n-1 y conserva un cero observado', () => {
    const resultado = resumirDispersion({ unidad: 'numero', valores: [0, null, 2, 4] });
    expect(resultado).toMatchObject({
      estado: 'lista',
      n: 3,
      faltantes: 1,
      media: 2,
      poblacional: { varianza: 8 / 3 },
      muestral: { varianza: 4, desviacion: 2 },
    });
    if (resultado.estado === 'lista') expect(resultado.poblacional.desviacion).toBeCloseTo(Math.sqrt(8 / 3));
  });

  it('no ofrece estimadores muestrales con un elemento ni rellena vacíos', () => {
    expect(resumirDispersion({ unidad: 'numero', valores: [null, 0] })).toMatchObject({
      estado: 'lista',
      n: 1,
      faltantes: 1,
      media: 0,
      poblacional: { varianza: 0, desviacion: 0 },
      muestral: null,
    });
    expect(resumirDispersion({ unidad: 'numero', valores: [null] })).toEqual({ estado: 'sinDatos' });
  });

  it('rechaza divisas mezcladas y valida una divisa aunque los montos incluyan ceros', () => {
    const mezcla = {
      unidad: 'moneda',
      valores: [
        { valor: 0, moneda: 'COP' },
        { valor: 3, moneda: 'USD' },
      ],
    } as const;
    expect(resumirDispersion(mezcla)).toEqual({ estado: 'monedasIncompatibles' });
    expect(regresionHistorica(mezcla)).toEqual({ estado: 'monedasIncompatibles' });
    expect(resumirDispersion({ unidad: 'moneda', valores: [{ valor: 0, moneda: 'mon3da' }] })).toEqual({
      estado: 'datosInvalidos',
    });
    expect(
      resumirDispersion({
        unidad: 'moneda',
        valores: [
          { valor: 2, moneda: '  cop  ' },
          { valor: 4, moneda: 'COP' },
        ],
      }),
    ).toMatchObject({ estado: 'lista', moneda: 'COP', n: 2, media: 3 });
  });

  it('no silencia valores corruptos ni devuelve cifras infinitas por desborde', () => {
    expect(resumirDispersion({ unidad: 'numero', valores: [1, 2, NaN, 4] })).toEqual({ estado: 'datosInvalidos' });
    expect(regresionHistorica({ unidad: 'numero', valores: [1, 2, Infinity, 4] })).toEqual({
      estado: 'datosInvalidos',
    });
    expect(resumirDispersion({ unidad: 'numero', valores: [-1e308, 1e308] })).toEqual({ estado: 'limiteNumerico' });
  });

  it('permanece estable si las variaciones pequeñas tienen una base grande', () => {
    const base = 1e12;
    expect(resumirDispersion({ unidad: 'numero', valores: [base, base + 1, base + 2] })).toMatchObject({
      estado: 'lista',
      media: base + 1,
      muestral: { varianza: 1, desviacion: 1 },
    });
  });
});

describe('regresión histórica descriptiva', () => {
  it('mantiene las distancias de periodos faltantes y devuelve extremos dentro de la muestra', () => {
    const resultado = regresionHistorica({ unidad: 'numero', valores: [null, 0, null, 20, 30, 40, null] });
    expect(resultado).toMatchObject({
      estado: 'lista',
      n: 4,
      faltantes: 3,
      primero: { indice: 1, valor: expect.any(Number) },
      ultimo: { indice: 5, valor: expect.any(Number) },
    });
    if (resultado.estado !== 'lista') return;
    expect(resultado.pendiente).toBeCloseTo(10);
    expect(resultado.rCuadrado).toBeCloseTo(1);
    expect(resultado.primero.valor).toBeCloseTo(0);
    expect(resultado.ultimo.valor).toBeCloseTo(40);
  });

  it('distingue un ajuste imperfecto, uno nulo y una serie constante sin R² definido', () => {
    const resultado = regresionHistorica({ unidad: 'numero', valores: [1, 2, 2, 4] });
    expect(resultado.estado).toBe('lista');
    if (resultado.estado === 'lista') expect(resultado.rCuadrado).toBeCloseTo(81 / 95);
    expect(regresionHistorica({ unidad: 'numero', valores: [3, 1, 4, 2] })).toMatchObject({
      estado: 'lista',
      rCuadrado: 0,
      pendiente: 0,
    });
    expect(regresionHistorica({ unidad: 'numero', valores: [7, 7, 7, 7] })).toMatchObject({
      estado: 'lista',
      rCuadrado: null,
      pendiente: 0,
    });
  });

  it('no ajusta la recta con menos de cuatro periodos observados', () =>
    expect(regresionHistorica({ unidad: 'numero', valores: [0, null, 20, 30] })).toMatchObject({
      estado: 'muestraInsuficiente',
      n: 3,
      faltantes: 1,
      minimo: 4,
    }));
});
