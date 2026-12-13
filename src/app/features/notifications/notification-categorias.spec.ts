import { describe, expect, it } from 'vitest';
import { contarPorCategoria, filtrarPorCategoria } from './notification-categorias';

const avisos = [
  { kind: 'payment.due', read: false },
  { kind: 'debt.created', read: true },
  { kind: 'payment.overdue', read: false },
  { kind: 'other', read: false },
];

describe('categorías de avisos', () => {
  it('cuenta los avisos por tipo e ignora los tipos sin avisos', () => {
    expect(contarPorCategoria(avisos)).toEqual([
      { tipo: 'vencimiento', total: 2 },
      { tipo: 'deuda', total: 1 },
      { tipo: 'general', total: 1 },
    ]);
  });

  it('filtra por tipo o devuelve todos con all', () => {
    expect(filtrarPorCategoria(avisos, 'deuda')).toHaveLength(1);
    expect(filtrarPorCategoria(avisos, 'all')).toHaveLength(4);
  });
});
