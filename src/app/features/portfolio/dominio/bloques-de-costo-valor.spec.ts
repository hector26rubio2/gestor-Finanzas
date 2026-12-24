import { describe, expect, it } from 'vitest';
import type { Investment } from '@core/state';
import { bloquesDeCostoValor } from './bloques-de-costo-valor';

const inversion = (id: string, valor: number, costo: number, moneda = 'COP'): Investment => ({
  id,
  name: `Inversión ${id}`,
  type: 'Fondo',
  value: valor,
  cost: costo,
  currency: moneda,
  netContributions: 0,
  sinValoracion: false,
});

const dinero = (valor: number, moneda: string) => `${moneda} ${valor}`;
const rendimiento = (valor: number, costo: number) => (costo ? `${valor / costo}` : '—');

describe('bloquesDeCostoValor', () => {
  it('arma un bloque por inversión con costo, valor y variación con tono', () => {
    const [bloque] = bloquesDeCostoValor([inversion('a', 1_100, 1_000)], dinero, rendimiento);

    expect(bloque).toMatchObject({
      id: 'a',
      nombre: 'Inversión a',
      costo: 'COP 1000',
      valor: 'COP 1100',
      variacion: '1.1',
      tono: 'sube',
      icono: 'arrowUp',
      clase: 'text-success',
    });
  });

  it('ordena de mayor a menor valor y limita a ocho', () => {
    const lista = Array.from({ length: 10 }, (_, i) => inversion(String(i), (i + 1) * 100, 100));

    const bloques = bloquesDeCostoValor(lista, dinero, rendimiento);

    expect(bloques).toHaveLength(8);
    expect(bloques.map((b) => b.id)).toEqual(['9', '8', '7', '6', '5', '4', '3', '2']);
  });

  it('marca la baja y el sin dato', () => {
    const [baja, sinCosto] = bloquesDeCostoValor(
      [inversion('b', 900, 1_000), inversion('c', 100, 0)],
      dinero,
      rendimiento,
    );

    expect(baja.tono).toBe('baja');
    expect(sinCosto.variacion).toBe('—');
    expect(sinCosto.tono).toBe('neutro');
  });

  it('formatea cada bloque con la moneda de su inversión', () => {
    const [bloque] = bloquesDeCostoValor([inversion('d', 10, 5, 'USD')], dinero, rendimiento);

    expect(bloque.valor).toBe('USD 10');
  });

  it('el ancho de la barra de valor es proporcional al mayor de costo y valor', () => {
    const [grande, chico] = bloquesDeCostoValor(
      [inversion('e', 200, 100), inversion('f', 50, 100)],
      dinero,
      rendimiento,
    );

    expect(grande.anchoCosto).toBe(50);
    expect(grande.anchoValor).toBe(100);
    expect(chico.anchoCosto).toBe(100);
    expect(chico.anchoValor).toBe(50);
  });
});
