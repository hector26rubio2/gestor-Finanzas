import { describe, expect, it } from 'vitest';
import {
  cifraDeCelda,
  etiquetaDeCelda,
  proximosDias,
  resumenDelDia,
  sinSemanasAjenas,
} from './calendario-tableta-logica';

describe('resumenDelDia', () => {
  it('separa ingresos y gastos y calcula el neto', () => {
    expect(resumenDelDia([{ amount: 100 }, { amount: -30 }, { amount: -20 }])).toEqual({
      ingresos: 100,
      gastos: 50,
      neto: 50,
      cantidad: 3,
    });
  });

  it('un día vacío no tiene importes', () => {
    expect(resumenDelDia([])).toEqual({ ingresos: 0, gastos: 0, neto: 0, cantidad: 0 });
  });
});

describe('sinSemanasAjenas', () => {
  it('descarta las semanas que no tocan el mes visible', () => {
    const dias = Array.from({ length: 42 }, (_, indice) => ({ current: indice >= 3 && indice < 33 }));
    expect(sinSemanasAjenas(dias)).toHaveLength(35);
  });
});

describe('cifraDeCelda', () => {
  it.each([
    [950, '950'],
    [34_200, '34 k'],
    [1_250_000, '1.3 M'],
    [-5_000, '5 k'],
  ])('%i se muestra como %s', (valor, esperado) => {
    expect(cifraDeCelda(valor)).toBe(esperado);
  });
});

describe('etiquetaDeCelda', () => {
  it('empieza con el texto visible de la celda para que el nombre accesible lo contenga', () => {
    const etiqueta = etiquetaDeCelda({
      dia: 14,
      ingresos: 345_000,
      gastos: 1_250_000,
      marca: 'Corte Visa',
      descripcion: 'lunes, 14 de diciembre, 3 movimientos',
    });
    expect(etiqueta.startsWith('14 +345 k −1.3 M Corte Visa')).toBe(true);
    expect(etiqueta).toContain('lunes, 14 de diciembre, 3 movimientos');
  });

  it('omite los importes que no existen', () => {
    expect(etiquetaDeCelda({ dia: 3, ingresos: 0, gastos: 0, marca: '', descripcion: 'x' })).toBe('3. x');
  });
});

describe('proximosDias', () => {
  it('lista siete días desde hoy con sus importes y marcas', () => {
    const dias = proximosDias('2026-12-30', 3, (iso) => ({
      ingresos: iso === '2026-12-31' ? 100 : 0,
      gastos: 0,
      marcas: [],
    }));
    expect(dias.map((dia) => dia.iso)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
    expect(dias[1].ingresos).toBe(100);
  });
});
