import { describe, expect, it } from 'vitest';
import { cupoDisponible, resumirTarjetasPorMoneda } from './cuentas-del-resumen';

describe('cupo disponible de las tarjetas', () => {
  it('suma el límite menos la deuda de cada tarjeta', () => {
    const deudas = new Map<unknown, number>();
    const a = { limit: 5000 };
    const b = { limit: 2000 };
    deudas.set(a, 1250);
    deudas.set(b, 500);
    expect(cupoDisponible([a, b], (t) => deudas.get(t) ?? 0)).toBe(5250);
  });

  it('no suma el cupo de otra moneda como si fuera COP, conserva los centavos USD', () => {
    const cop = { currency: 'COP', limit: 20_000_000, deuda: 5_905_800 };
    const usd = { currency: 'USD', limit: 2000, deuda: 123.45 };
    expect(resumirTarjetasPorMoneda([cop, usd], (tarjeta) => tarjeta.deuda)).toEqual([
      { moneda: 'COP', deuda: 5_905_800, cupo: 14_094_200 },
      { moneda: 'USD', deuda: 123.45, cupo: 1876.55 },
    ]);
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
