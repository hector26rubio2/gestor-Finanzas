import { describe, expect, it } from 'vitest';
import { datosDeFichaMovil, presentacionDeOperacion, presentacionDeValorizacion } from './historial-de-inversion';

describe('presentacionDeOperacion', () => {
  it.each([
    [1, 'contribution', 'arrowDown', '+', 'text-success'],
    [2, 'withdrawal', 'arrowUp', '−', 'text-destructive'],
    [3, 'buy', 'plus', '+', 'text-success'],
    [4, 'sell', 'cash', '−', 'text-destructive'],
    [5, 'dividend', 'percent', '+', 'text-success'],
    [6, 'fee', 'tag', '−', 'text-destructive'],
  ])('tipo %i: %s con icono %s y signo %s', (tipo, clave, icono, signo, claseDeImporte) => {
    expect(presentacionDeOperacion(tipo)).toMatchObject({ clave, icono, signo, claseDeImporte });
  });

  it('un tipo desconocido se trata como aporte', () => {
    expect(presentacionDeOperacion(99).clave).toBe('contribution');
  });

  it('cada tipo tiene tinte propio según el signo', () => {
    expect(presentacionDeOperacion(1).tinte).toBe('bg-success-soft text-success');
    expect(presentacionDeOperacion(2).tinte).toBe('bg-danger-soft text-destructive');
  });
});

describe('presentacionDeValorizacion', () => {
  it('mapea la fuente a clave e icono', () => {
    expect(presentacionDeValorizacion(1)).toMatchObject({ clave: 'marketPrice', icono: 'trendUp' });
    expect(presentacionDeValorizacion(2)).toMatchObject({ clave: 'statement', icono: 'list' });
    expect(presentacionDeValorizacion(3)).toMatchObject({ clave: 'manual', icono: 'edit' });
  });

  it('una fuente desconocida se trata como manual', () => {
    expect(presentacionDeValorizacion(42).clave).toBe('manual');
  });
});

describe('datosDeFichaMovil', () => {
  const hechos: [string, string][] = [
    ['Instrumento', 'CDT'],
    ['Riesgo', 'Bajo'],
    ['Institución', '—'],
    ['Unidades', '0'],
    ['Costo', '$ 100'],
    ['Valor', '$ 110'],
    ['Ganancia', '$ 10'],
    ['Variación', '10.0 %'],
  ];

  it('quita lo que ya muestra la cabecera, lo vacío y las unidades en cero', () => {
    const datos = datosDeFichaMovil(hechos, { excluir: ['Instrumento', 'Valor'], conTono: [] }, 'text-success');

    expect(datos.map((dato) => dato.etiqueta)).toEqual(['Riesgo', 'Costo', 'Ganancia', 'Variación']);
  });

  it('aplica la clase de variación solo a las etiquetas con tono', () => {
    const datos = datosDeFichaMovil(
      hechos,
      { excluir: ['Instrumento', 'Valor'], conTono: ['Ganancia', 'Variación'] },
      'text-destructive',
    );

    expect(datos.filter((dato) => dato.clase).map((dato) => dato.etiqueta)).toEqual(['Ganancia', 'Variación']);
    expect(datos.find((dato) => dato.etiqueta === 'Costo')?.clase).toBe('');
  });
});
