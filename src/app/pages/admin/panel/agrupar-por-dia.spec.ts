import { describe, expect, it } from 'vitest';
import { agruparPorDia } from './agrupar-por-dia';

const ahora = new Date(2026, 11, 12, 15, 0);
const evento = (id: string, fecha: Date) => ({ id, createdAt: fecha.toISOString() });

describe('agruparPorDia', () => {
  it('separa hoy, ayer y días anteriores conservando el orden', () => {
    const grupos = agruparPorDia(
      [
        evento('a', new Date(2026, 11, 12, 10, 0)),
        evento('b', new Date(2026, 11, 12, 1, 0)),
        evento('c', new Date(2026, 11, 11, 23, 0)),
        evento('d', new Date(2026, 11, 7, 9, 0)),
      ],
      ahora,
    );
    expect(grupos.map((g) => g.relativo)).toEqual(['today', 'yesterday', null]);
    expect(grupos.map((g) => g.elementos.map((e) => e.id))).toEqual([['a', 'b'], ['c'], ['d']]);
  });

  it('un mismo día lejano forma un solo grupo con su fecha', () => {
    const grupos = agruparPorDia(
      [evento('a', new Date(2026, 10, 3, 20, 0)), evento('b', new Date(2026, 10, 3, 8, 0))],
      ahora,
    );
    expect(grupos).toHaveLength(1);
    expect(grupos[0].relativo).toBeNull();
    expect(grupos[0].elementos).toHaveLength(2);
  });

  it('sin elementos devuelve lista vacía', () => {
    expect(agruparPorDia([], ahora)).toEqual([]);
  });
});
