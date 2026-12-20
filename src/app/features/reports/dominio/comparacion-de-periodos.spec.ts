import { describe, expect, it } from 'vitest';
import type { Movement } from '@core/state';
import {
  cambiosDeCategorias,
  datosParaComparar,
  rangoDeComparacion,
  variacionDeReporte,
} from './comparacion-de-periodos';
import { csvDeComparacion, textoParaCsv } from './csv-de-comparacion';

const mes = { start: '2026-03-01', end: '2026-03-12' };
const m = (id: string, date: string, effect: Movement['effect'], amount: number, category = 'Mercado'): Movement => ({
  id,
  date,
  effect,
  amount,
  category,
  kind: 'expense',
  description: id,
  accountId: 'cuenta',
  status: 'confirmed',
});

describe('Comparación de Reportes', () => {
  it('mantiene el mismo corte mensual, tampoco incluye el resto del mes anterior', () => {
    expect(rangoDeComparacion(mes, 1, 'anterior')).toEqual({ start: '2026-02-01', end: '2026-02-12' });
    expect(rangoDeComparacion({ start: '2025-11-01', end: '2026-01-08' }, 3, 'anterior')).toEqual({
      start: '2025-08-01',
      end: '2025-10-08',
    });
    expect(rangoDeComparacion(mes, 1, 'ninguna')).toBeNull();
  });

  it('acota un día inexistente al fin de mes en comparaciones bisiestas', () => {
    expect(rangoDeComparacion({ start: '2024-03-01', end: '2024-03-31' }, 1, 'anterior')).toEqual({
      start: '2024-02-01',
      end: '2024-02-29',
    });
    expect(rangoDeComparacion({ start: '2024-02-01', end: '2024-02-29' }, 1, 'anioAnterior')).toEqual({
      start: '2023-02-01',
      end: '2023-02-28',
    });
  });

  it('usa el efecto económico del libro, descarta transferencias y no consume movimientos fuera del corte', () => {
    const datos = datosParaComparar(
      [
        m('salario', '2026-03-01', 'income', 100),
        m('gasto', '2026-03-12', 'expense', -25),
        m('reverso', '2026-03-12', 'expense', 5),
        m('transferencia', '2026-03-10', 'neutral', -500),
        m('fuera', '2026-03-13', 'expense', -700),
      ],
      mes,
    );
    expect(datos).toMatchObject({ ingreso: 100, gasto: 20, neto: 80 });
    expect([...datos.categorias.values()]).toEqual([{ id: null, nombre: 'Mercado', monto: 20 }]);
  });

  it('sin base no inventa porcentajes y expresa mejoras de un neto negativo con signo positivo', () => {
    expect(variacionDeReporte(10, 0)).toEqual({ actual: 10, anterior: 0, diferencia: 10, porcentaje: null });
    expect(variacionDeReporte(0, 0).porcentaje).toBeNull();
    expect(variacionDeReporte(120, 100).porcentaje).toBe(20);
    expect(variacionDeReporte(-10, -20).porcentaje).toBe(50);
  });

  it('conserva categorías nuevas y desaparecidas y no expone un id para categorías ambiguas', () => {
    const cambios = cambiosDeCategorias(
      new Map([
        ['id:mercado', { id: 'mercado', nombre: 'Mercado actual', monto: 100 }],
        ['id:servicios', { id: 'servicios', nombre: 'Servicios', monto: 25 }],
      ]),
      new Map([
        ['id:mercado', { id: 'mercado', nombre: 'Mercado anterior', monto: 100 }],
        ['nombre:Otro', { id: null, nombre: 'Otro', monto: 10 }],
      ]),
    );
    expect(cambios).toEqual([
      { id: 'servicios', nombre: 'Servicios', actual: 25, anterior: 0, diferencia: 25, porcentaje: null },
      { id: null, nombre: 'Otro', actual: 0, anterior: 10, diferencia: -10, porcentaje: -100 },
    ]);
  });

  it('marca un CSV incompleto con ambos rangos y omite sus cifras', () => {
    const filas = csvDeComparacion(
      {
        estado: 'incompleta',
        periodo: mes,
        ingresos: null,
        gastos: null,
        neto: null,
        categorias: [],
        recurrente: null,
        sinVinculo: null,
        recurrencias: [],
        mesesDeRecurrencias: [],
      },
      { start: '2026-04-01', end: '2026-04-12' },
      (clave) => clave,
    );
    expect(filas.join('\n')).toContain('2026-03-12');
    expect(filas.join('\n')).toContain('2026-04-12');
    expect(filas.join('\n')).toContain('reports.comparison.status.incompleta');
    expect(filas.join('\n')).not.toContain('reports.comparison.column.percent');
  });

  it('deja vacío el porcentaje no comparable y conserva ceros monetarios en CSV', () => {
    const filas = csvDeComparacion(
      {
        estado: 'lista',
        periodo: mes,
        ingresos: variacionDeReporte(150, 0),
        gastos: null,
        neto: null,
        categorias: [],
        recurrente: null,
        sinVinculo: null,
        recurrencias: [],
        mesesDeRecurrencias: [],
      },
      mes,
      (clave) => clave,
    );
    expect(filas.join('\n')).toContain('reports.legend.income;150;0;150;');
    expect(textoParaCsv('Mercado')).toBe('Mercado');
    expect(textoParaCsv(' =Fórmula()')).toBe("' =Fórmula()");
  });
});
