import { describe, expect, it } from 'vitest';
import { filasOcultas, filasVisibles } from './filas-visibles';

const filas = Array.from({ length: 9 }, (_, i) => i);

describe('filasVisibles', () => {
  it('recorta a 6 filas mientras no se expande', () => {
    expect(filasVisibles(filas, false)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(filasOcultas(9, false)).toBe(3);
  });

  it('expandida muestra todas y no hay ocultas', () => {
    expect(filasVisibles(filas, true)).toHaveLength(9);
    expect(filasOcultas(9, true)).toBe(0);
  });

  it('con pocas filas no oculta nada', () => {
    expect(filasVisibles([1, 2], false)).toEqual([1, 2]);
    expect(filasOcultas(2, false)).toBe(0);
  });
});
