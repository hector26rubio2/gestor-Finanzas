import { describe, expect, it } from 'vitest';
import { Movement } from '@core/state';
import { categoriasFrecuentes } from './categorias-frecuentes';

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
