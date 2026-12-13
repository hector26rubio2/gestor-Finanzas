import { describe, expect, it } from 'vitest';
import { cupoDisponible } from './cuentas-del-resumen';

describe('cupo disponible de las tarjetas', () => {
  it('suma el límite menos la deuda de cada tarjeta', () => {
    const deudas = new Map<unknown, number>();
    const a = { limit: 5000 };
    const b = { limit: 2000 };
    deudas.set(a, 1250);
    deudas.set(b, 500);
    expect(cupoDisponible([a, b], (t) => deudas.get(t) ?? 0)).toBe(5250);
  });

  it('una tarjeta pasada del límite no resta cupo a las demás', () => {
    const a = { limit: 1000 };
    const b = { limit: 3000 };
    expect(cupoDisponible([a, b], (t) => (t === a ? 1500 : 500))).toBe(2500);
  });

  it('una tarjeta sin límite no aporta cupo', () => {
    expect(cupoDisponible([{}], () => 100)).toBe(0);
  });

  it('sin tarjetas el cupo es cero', () => {
    expect(cupoDisponible([], () => 0)).toBe(0);
  });
});
