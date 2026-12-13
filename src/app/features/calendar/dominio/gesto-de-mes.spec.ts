import { describe, expect, it } from 'vitest';
import { UMBRAL_DE_GESTO, gestoDeMes } from './gesto-de-mes';

describe('gestoDeMes', () => {
  it('deslizar a la izquierda pasa al mes siguiente', () => {
    expect(gestoDeMes(-80, 5)).toBe(1);
  });

  it('deslizar a la derecha vuelve al mes anterior', () => {
    expect(gestoDeMes(80, -5)).toBe(-1);
  });

  it('un movimiento corto no cambia de mes', () => {
    expect(gestoDeMes(UMBRAL_DE_GESTO - 1, 0)).toBe(0);
    expect(gestoDeMes(-(UMBRAL_DE_GESTO - 1), 0)).toBe(0);
  });

  it('el umbral exacto cuenta como gesto', () => {
    expect(gestoDeMes(-UMBRAL_DE_GESTO, 0)).toBe(1);
  });

  it('un gesto más vertical que horizontal es un desplazamiento de la página', () => {
    expect(gestoDeMes(-60, 90)).toBe(0);
    expect(gestoDeMes(60, -60)).toBe(0);
  });
});
