import { describe, expect, it } from 'vitest';
import { usoDeCredito } from './uso-de-credito';

describe('usoDeCredito', () => {
  it('calcula porcentaje, disponible y nivel sano', () => {
    expect(usoDeCredito(1_250_000, 5_000_000)).toEqual({ porcentaje: 25, disponible: 3_750_000, nivel: 'ok' });
  });

  it('marca alerta por encima del umbral sano', () => {
    expect(usoDeCredito(3_000_000, 5_000_000).nivel).toBe('alerta');
  });

  it('marca excedido cuando la deuda llega al límite', () => {
    expect(usoDeCredito(6_000_000, 5_000_000)).toEqual({ porcentaje: 100, disponible: 0, nivel: 'excedido' });
  });

  it('sin límite no hay porcentaje ni disponible', () => {
    expect(usoDeCredito(500, 0)).toEqual({ porcentaje: 0, disponible: 0, nivel: 'ok' });
    expect(usoDeCredito(500, undefined)).toEqual({ porcentaje: 0, disponible: 0, nivel: 'ok' });
  });

  it('deuda negativa se trata como cero', () => {
    expect(usoDeCredito(-10, 100)).toEqual({ porcentaje: 0, disponible: 100, nivel: 'ok' });
  });
});
