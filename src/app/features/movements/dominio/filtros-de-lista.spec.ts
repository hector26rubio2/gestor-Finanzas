import { describe, expect, it } from 'vitest';
import { Movement } from '@core/state';
import {
  categoriasFrecuentes,
  cifraDelResumen,
  filtrarPorCategoria,
  filtrarPorTexto,
  filtrarPorTipo,
  periodosRapidos,
  principalesCategoriasDeGasto,
} from './filtros-de-lista';

const movimiento = (extra: Partial<Movement>): Movement => ({
  id: Math.random().toString(),
  date: '2026-09-01',
  description: 'x',
  accountId: 'a',
  category: 'Comida',
  kind: 'expense',
  amount: -100,
  status: 'confirmed',
  ...extra,
});

describe('periodosRapidos', () => {
  it('deriva este mes, el mes anterior, este año y todo desde hoy', () => {
    expect(periodosRapidos('2026-09-15')).toEqual([
      { id: 'mes', periodo: '2026-09' },
      { id: 'anterior', periodo: '2026-08' },
      { id: 'anio', periodo: '2026' },
      { id: 'todo', periodo: 'all' },
    ]);
  });

  it('cruza el año al pedir el mes anterior de enero', () => {
    expect(periodosRapidos('2026-01-05')[1]).toEqual({ id: 'anterior', periodo: '2025-12' });
  });
});

describe('categoriasFrecuentes', () => {
  it('ordena por cantidad de movimientos y respeta el límite', () => {
    const lista = [
      movimiento({ category: 'Hogar' }),
      movimiento({ category: 'Comida' }),
      movimiento({ category: 'Comida' }),
      movimiento({ category: 'Ocio' }),
    ];
    expect(categoriasFrecuentes(lista, 2)).toEqual(['Comida', 'Hogar']);
  });

  it('ignora categorías vacías', () => {
    expect(categoriasFrecuentes([movimiento({ category: '' })], 5)).toEqual([]);
  });
});

describe('filtrarPorCategoria', () => {
  const filas = [{ raw: movimiento({ category: 'Comida' }) }, { raw: movimiento({ category: 'Hogar' }) }];

  it('sin categoría devuelve todo', () => {
    expect(filtrarPorCategoria(filas, null)).toHaveLength(2);
  });

  it('con categoría deja solo las que coinciden', () => {
    expect(filtrarPorCategoria(filas, 'Hogar')).toEqual([filas[1]]);
  });
});

describe('principalesCategoriasDeGasto', () => {
  it('suma gastos por categoría con su porcentaje y ordena de mayor a menor', () => {
    const lista = [
      movimiento({ category: 'Comida', amount: -300 }),
      movimiento({ category: 'Hogar', amount: -100 }),
      movimiento({ category: 'Comida', amount: -100 }),
      movimiento({ category: 'Sueldo', kind: 'income', amount: 5000 }),
    ];
    expect(principalesCategoriasDeGasto(lista, 5)).toEqual([
      { category: 'Comida', amount: 400, percent: 80 },
      { category: 'Hogar', amount: 100, percent: 20 },
    ]);
  });

  it('recorta al límite', () => {
    const lista = [
      movimiento({ category: 'A', amount: -3 }),
      movimiento({ category: 'B', amount: -2 }),
      movimiento({ category: 'C', amount: -1 }),
    ];
    expect(principalesCategoriasDeGasto(lista, 2).map((fila) => fila.category)).toEqual(['A', 'B']);
  });

  it('sin gastos devuelve lista vacía', () => {
    expect(principalesCategoriasDeGasto([], 3)).toEqual([]);
  });
});

describe('filtrarPorTexto', () => {
  const filas = [
    { description: 'Supermercado Éxito', category: 'Alimentación', account: 'Ahorros' },
    { description: 'Pago de arriendo', category: 'Hogar', account: 'Corriente' },
  ];

  it('sin texto devuelve todo', () => {
    expect(filtrarPorTexto(filas, '  ')).toHaveLength(2);
  });

  it('busca sin distinguir mayúsculas en descripción, categoría y cuenta', () => {
    expect(filtrarPorTexto(filas, 'éxito')).toEqual([filas[0]]);
    expect(filtrarPorTexto(filas, 'HOGAR')).toEqual([filas[1]]);
    expect(filtrarPorTexto(filas, 'ahorros')).toEqual([filas[0]]);
  });

  it('sin coincidencias devuelve vacío', () => {
    expect(filtrarPorTexto(filas, 'zzz')).toEqual([]);
  });
});

describe('filtrarPorTipo', () => {
  const filas = [
    { raw: movimiento({ id: 'g', kind: 'expense', amount: -100 }) },
    { raw: movimiento({ id: 'i', kind: 'income', amount: 500 }) },
  ];

  it('todos deja todas las filas', () => {
    expect(filtrarPorTipo(filas, 'todos')).toHaveLength(2);
  });

  it('gasto e ingreso dejan solo el tipo elegido', () => {
    expect(filtrarPorTipo(filas, 'gasto').map((fila) => fila.raw.id)).toEqual(['g']);
    expect(filtrarPorTipo(filas, 'ingreso').map((fila) => fila.raw.id)).toEqual(['i']);
  });
});

describe('cifraDelResumen', () => {
  const completa = (v: number) => `full:${v}`;
  const compacta = (v: number) => `short:${v}`;

  it('usa la cifra completa bajo un millón', () => {
    expect(cifraDelResumen(999_999, completa, compacta)).toBe('full:999999');
    expect(cifraDelResumen(0, completa, compacta)).toBe('full:0');
  });

  it('usa la compacta desde un millón, también en negativos', () => {
    expect(cifraDelResumen(1_000_000, completa, compacta)).toBe('short:1000000');
    expect(cifraDelResumen(-2_270_000, completa, compacta)).toBe('short:-2270000');
  });
});
