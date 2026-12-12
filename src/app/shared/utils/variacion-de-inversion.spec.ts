import { describe, expect, it } from 'vitest';
import { variacionDeInversion } from './variacion-de-inversion';

describe('variacionDeInversion', () => {
  it('sube en verde con flecha arriba cuando el valor supera el costo', () => {
    expect(variacionDeInversion(1_100, 1_000)).toEqual({
      tono: 'sube',
      icono: 'arrowUp',
      clase: 'text-success',
    });
  });

  it('baja en rojo con flecha abajo cuando el valor es menor al costo', () => {
    expect(variacionDeInversion(400, 500)).toEqual({
      tono: 'baja',
      icono: 'arrowDown',
      clase: 'text-destructive',
    });
  });

  it('queda gris y sin flecha si valor y costo son iguales', () => {
    expect(variacionDeInversion(500, 500)).toEqual({
      tono: 'neutro',
      icono: null,
      clase: 'text-muted-foreground',
    });
  });

  it('queda gris y sin flecha si no hay costo para comparar', () => {
    expect(variacionDeInversion(500, 0).tono).toBe('neutro');
    expect(variacionDeInversion(0, 0).icono).toBeNull();
  });

  it('queda gris y sin flecha si la inversión no tiene valorización', () => {
    expect(variacionDeInversion(0, 1_000, true)).toEqual({
      tono: 'neutro',
      icono: null,
      clase: 'text-muted-foreground',
    });
  });
});
