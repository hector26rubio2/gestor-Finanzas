import { describe, expect, it } from 'vitest';
import { tablaDeVista } from './tabla-de-vista';

const formato = (valor: number) => `$${valor}`;

describe('tablaDeVista', () => {
  it('arma filas por categoría del eje con una columna por serie', () => {
    const tabla = tablaDeVista(
      {
        xAxis: { type: 'category', data: ['Ene', 'Feb'] },
        series: [
          { name: 'Ingresos', type: 'bar', data: [10, 20] },
          { name: 'Gastos', type: 'bar', data: [5, 8] },
        ],
      },
      formato,
    );
    expect(tabla?.columnas).toEqual(['', 'Ingresos', 'Gastos']);
    expect(tabla?.filas).toEqual([
      ['Ene', '$10', '$5'],
      ['Feb', '$20', '$8'],
    ]);
  });

  it('lee nombre y valor de las series circulares', () => {
    const tabla = tablaDeVista(
      {
        series: [
          {
            type: 'pie',
            data: [
              { name: 'Mercado', value: 40 },
              { name: 'Ocio', value: 10 },
            ],
          },
        ],
      },
      formato,
    );
    expect(tabla?.columnas).toHaveLength(2);
    expect(tabla?.filas).toEqual([
      ['Mercado', '$40'],
      ['Ocio', '$10'],
    ]);
  });

  it('acepta pares categoría y valor en los datos de la serie', () => {
    const tabla = tablaDeVista(
      {
        series: [
          {
            type: 'bar',
            name: 'Total',
            data: [
              ['A', 3],
              ['B', 4],
            ],
          },
        ],
      },
      formato,
    );
    expect(tabla?.filas).toEqual([
      ['A', '$3'],
      ['B', '$4'],
    ]);
  });

  it('devuelve null si no hay datos tabulares', () => {
    expect(tablaDeVista({ series: [{ type: 'sankey', links: [] }] }, formato)).toBeNull();
    expect(tablaDeVista({}, formato)).toBeNull();
  });
});
