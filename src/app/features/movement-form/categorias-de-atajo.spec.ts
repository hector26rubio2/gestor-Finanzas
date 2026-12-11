import { describe, expect, it } from 'vitest';
import type { Movement } from '@core/state';
import { categoriasDeAtajo } from './categorias-de-atajo';

const gasto = (category: string, kind: Movement['kind'] = 'expense'): Movement => ({
  id: Math.random().toString(),
  date: '2026-09-01',
  description: 'x',
  accountId: 'a',
  category,
  kind,
  amount: -1,
  status: 'confirmed',
});

const todas = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];

describe('categoriasDeAtajo', () => {
  it('pone primero las más usadas del tipo y completa con el resto hasta siete', () => {
    const movimientos = [gasto('C'), gasto('C'), gasto('B'), gasto('Z'), gasto('A', 'income'), gasto('A', 'income')];
    expect(categoriasDeAtajo(todas, movimientos, 'expense', '')).toEqual(['C', 'B', 'A', 'D', 'E', 'F', 'G']);
  });

  it('sin historial sigue el orden del catálogo', () => {
    expect(categoriasDeAtajo(todas, [], 'expense', '')).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
  });

  it('la categoría elegida fuera del atajo entra en el último lugar', () => {
    expect(categoriasDeAtajo(todas, [], 'expense', 'I')).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'I']);
  });

  it('con pocas categorías muestra solo las que hay', () => {
    expect(categoriasDeAtajo(['A', 'B'], [], 'expense', '')).toEqual(['A', 'B']);
  });
});
