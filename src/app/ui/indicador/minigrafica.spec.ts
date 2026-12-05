import { describe, expect, it } from 'vitest';
import { rutasDeMinigrafica } from './minigrafica';

describe('minigráfica', () => {
  it('sin al menos dos puntos no dibuja nada', () => {
    expect(rutasDeMinigrafica([], 100, 40)).toBeNull();
    expect(rutasDeMinigrafica([5], 100, 40)).toBeNull();
  });

  it('ignora valores no finitos', () => {
    expect(rutasDeMinigrafica([Number.NaN, 3], 100, 40)).toBeNull();
  });

  it('el mayor valor queda arriba y el menor abajo, de izquierda a derecha', () => {
    const rutas = rutasDeMinigrafica([0, 10], 100, 40, 2)!;
    expect(rutas.linea).toBe('M0 38 L100 2');
  });

  it('el área cierra la forma hasta la base', () => {
    const rutas = rutasDeMinigrafica([0, 10], 100, 40, 2)!;
    expect(rutas.area).toBe('M0 38 L100 2 L100 40 L0 40 Z');
  });

  it('una serie plana se dibuja a media altura', () => {
    expect(rutasDeMinigrafica([4, 4, 4], 100, 40)!.linea).toBe('M0 20 L50 20 L100 20');
  });
});
