import type { Movement } from '@core/modelo/view-model';
import { describe, expect, it } from 'vitest';
import { calendarioDeGasto, calidadYGasto, mesesDelCalendario } from './calidad-y-picos-de-reportes';

const rango = { start: '2026-02-01', end: '2026-02-28' };

function movimiento(cambios: Partial<Movement> = {}): Movement {
  return {
    id: 'uno',
    date: '2026-02-02',
    description: 'Mercado',
    accountId: 'cuenta',
    category: 'Comida',
    kind: 'expense',
    effect: 'expense',
    amount: -100,
    status: 'confirmed',
    ...cambios,
  };
}

describe('calidad y picos de Reportes', () => {
  it('reconcilia gasto neto y marca el pico sobre la mediana de días con gasto positivo', () => {
    const dias = Array.from({ length: 5 }, (_, indice) =>
      movimiento({ id: String(indice), date: '2026-02-0' + (indice + 2) }),
    );
    const resultado = calidadYGasto(
      [
        ...dias,
        movimiento({ id: 'pico', date: '2026-02-06', amount: -240 }),
        movimiento({ id: 'reverso', anulado: true, date: '2026-02-06', amount: 40 }),
        movimiento({ id: 'ingreso', date: '2026-02-07', kind: 'income', effect: 'income', amount: 900 }),
        movimiento({ id: 'aporte', date: '2026-02-06', effect: 'neutral', amount: -3000 }),
        movimiento({ id: 'pendiente', date: '2026-02-06', status: 'pending', amount: -2000 }),
        movimiento({ id: 'original-revertido', date: '2026-02-07', anulado: true, amount: -40 }),
        movimiento({ id: 'fuera', date: '2026-01-31', amount: -1000 }),
      ],
      rango,
      [],
      true,
    );

    expect(resultado.referencia).toBe(100);
    expect(resultado.movimientosEconomicos).toBe(7);
    expect(resultado.picoMayor).toEqual({ fecha: '2026-02-06', gasto: 300, observaciones: 3, pico: true });
    expect(resultado.dias.reduce((suma, dia) => suma + dia.gasto, 0)).toBe(740);
  });

  it('solo avisa de posibles coincidencias entre identificadores distintos', () => {
    const resultado = calidadYGasto(
      [
        movimiento({ id: 'a', category: ' Sin categoría ', description: 'Un  gasto' }),
        movimiento({ id: 'a', category: ' Sin categoría ', description: 'Un  gasto' }),
        movimiento({ id: 'b', category: 'sin categoría', description: ' un gasto ' }),
        movimiento({ id: 'c', category: 'sin categoría', description: 'un gasto', accountId: 'otra' }),
        movimiento({ id: 'd', category: 'sin categoría', description: 'un gasto', originalCurrency: 'USD' }),
        movimiento({ id: 'e', category: '', description: 'otro gasto', date: '2026-02-05' }),
        movimiento({ id: 'sin-nota', description: ' ' }),
        movimiento({ id: 'sin-nota-2', description: '' }),
      ],
      rango,
      ['Sin categoría'],
      true,
    );

    expect(resultado.gruposCoincidentes).toBe(1);
    expect(resultado.referencia).toBeNull();
    expect(resultado.sinClasificar).toBe(6);
    expect(calidadYGasto([movimiento(), movimiento()], rango, [], true).gruposCoincidentes).toBe(0);
  });

  it('en cobertura parcial no calcula umbrales ni posibles duplicados', () => {
    const dias = Array.from({ length: 5 }, (_, indice) =>
      movimiento({ id: String(indice), date: '2026-02-0' + (indice + 2) }),
    );
    const resultado = calidadYGasto([...dias, movimiento({ category: '', id: 'extra' })], rango, [], false);

    expect(resultado).toMatchObject({
      coberturaCompleta: false,
      referencia: null,
      gruposCoincidentes: null,
      sinClasificar: 1,
    });
    expect(resultado.dias).toHaveLength(5);
    expect(resultado.dias.every((dia) => !dia.pico)).toBe(true);
  });

  it('ordena los meses, alinea semanas al lunes y marca los días fuera del intervalo', () => {
    const intervalo = { start: '2025-12-15', end: '2026-02-06' };
    expect(mesesDelCalendario(intervalo)).toEqual(['2025-12', '2026-01', '2026-02']);
    const celdas = calendarioDeGasto('2026-02', intervalo, []);
    expect(celdas).toHaveLength(35);
    expect(celdas.slice(0, 6)).toEqual(Array.from({ length: 6 }, () => null));
    expect(celdas[6]).toMatchObject({ fecha: '2026-02-01', dentroDelPeriodo: true });
    expect(celdas[12]).toMatchObject({ fecha: '2026-02-07', dentroDelPeriodo: false });
    expect(calendarioDeGasto('', intervalo, [])).toEqual([]);
    expect(mesesDelCalendario({ start: 'inválido', end: '2026-02-15' })).toEqual([]);
  });
});
