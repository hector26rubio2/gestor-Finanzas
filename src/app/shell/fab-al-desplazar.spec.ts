import { describe, expect, it } from 'vitest';
import { visibleTrasDesplazar } from './fab-al-desplazar';

describe('Botón flotante al desplazar', () => {
  it('arriba del todo siempre es visible', () => {
    expect(visibleTrasDesplazar(300, 0, false)).toBe(true);
    expect(visibleTrasDesplazar(5, -20, false)).toBe(true);
  });

  it('al bajar más del umbral se oculta', () => {
    expect(visibleTrasDesplazar(100, 140, true)).toBe(false);
  });

  it('al subir más del umbral reaparece', () => {
    expect(visibleTrasDesplazar(400, 300, false)).toBe(true);
  });

  it('un temblor bajo el umbral mantiene el estado', () => {
    expect(visibleTrasDesplazar(100, 104, true)).toBe(true);
    expect(visibleTrasDesplazar(100, 104, false)).toBe(false);
    expect(visibleTrasDesplazar(104, 100, false)).toBe(false);
  });
});
