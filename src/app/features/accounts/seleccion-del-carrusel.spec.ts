import { describe, expect, it } from 'vitest';
import type { Account } from '@core/state';
import { cuentaEnIndice, elementosDelCarrusel, indiceAjustado } from './seleccion-del-carrusel';

const cuenta = (id: string, type: Account['type'] = 'savings'): Account => ({
  id,
  name: id,
  type,
  currency: 'COP',
  openingBalance: 0,
});

describe('selección del carrusel de cuentas', () => {
  const ahorros = cuenta('ahorros');
  const efectivo = cuenta('efectivo', 'cash');
  const visa = cuenta('visa', 'credit');

  it('pone las cuentas primero y las tarjetas de crédito al final', () => {
    expect(elementosDelCarrusel([visa, ahorros, efectivo])).toEqual([ahorros, efectivo, visa]);
  });

  it('conserva el orden dentro de cada grupo', () => {
    const otra = cuenta('otra', 'credit');
    expect(elementosDelCarrusel([otra, efectivo, visa, ahorros]).map((c) => c.id)).toEqual([
      'efectivo',
      'ahorros',
      'otra',
      'visa',
    ]);
  });

  it('devuelve la cuenta del índice elegido', () => {
    const lista = [ahorros, efectivo, visa];
    expect(cuentaEnIndice(lista, 0)).toBe(ahorros);
    expect(cuentaEnIndice(lista, 2)).toBe(visa);
  });

  it('no devuelve cuenta en la tarjeta de agregar ni fuera de rango', () => {
    const lista = [ahorros, efectivo];
    expect(cuentaEnIndice(lista, 2)).toBeNull();
    expect(cuentaEnIndice(lista, -1)).toBeNull();
    expect(cuentaEnIndice([], 0)).toBeNull();
  });

  it('ajusta el índice cuando el filtro deja menos elementos', () => {
    expect(indiceAjustado(5, 3, true)).toBe(3);
    expect(indiceAjustado(5, 3, false)).toBe(2);
    expect(indiceAjustado(1, 3, true)).toBe(1);
    expect(indiceAjustado(2, 0, false)).toBe(0);
  });
});
