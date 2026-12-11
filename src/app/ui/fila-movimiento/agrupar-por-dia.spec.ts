import { describe, expect, it } from 'vitest';
import { agruparPorDia, etiquetaDeDia } from './agrupar-por-dia';

const TEXTOS = { hoy: 'Hoy', ayer: 'Ayer' };

describe('agrupar movimientos por día', () => {
  it('etiqueta hoy y ayer con su fecha larga', () => {
    expect(etiquetaDeDia('2025-01-21', '2025-01-21', 'es-CO', TEXTOS)).toBe('Hoy · 21 de enero');
    expect(etiquetaDeDia('2025-01-20', '2025-01-21', 'es-CO', TEXTOS)).toBe('Ayer · 20 de enero');
    expect(etiquetaDeDia('2025-01-18', '2025-01-21', 'es-CO', TEXTOS)).toBe('18 de enero');
  });

  it('ayer cruza correctamente el cambio de mes y de año', () => {
    expect(etiquetaDeDia('2024-12-31', '2025-01-01', 'es-CO', TEXTOS)).toBe('Ayer · 31 de diciembre de 2024');
  });

  it('agrupa conservando el orden de aparición', () => {
    const filas = [
      { date: '2025-01-21', id: 'a' },
      { date: '2025-01-21', id: 'b' },
      { date: '2025-01-20', id: 'c' },
      { date: '2025-01-18', id: 'd' },
    ];
    const grupos = agruparPorDia(filas, '2025-01-21', 'es-CO', TEXTOS);
    expect(grupos.map((g) => g.fecha)).toEqual(['2025-01-21', '2025-01-20', '2025-01-18']);
    expect(grupos[0].items.map((i) => i.id)).toEqual(['a', 'b']);
    expect(grupos[1].etiqueta).toBe('Ayer · 20 de enero');
  });

  it('muestra el año solo cuando no es el actual', () => {
    expect(etiquetaDeDia('2024-11-03', '2025-01-21', 'es-CO', TEXTOS)).toBe('3 de noviembre de 2024');
    expect(etiquetaDeDia('2024-12-31', '2025-01-01', 'es-CO', TEXTOS)).toBe('Ayer · 31 de diciembre de 2024');
    expect(etiquetaDeDia('2024-11-03', '2025-01-21', 'en-US', TEXTOS)).toBe('November 3, 2024');
  });

  it('sin movimientos no hay grupos', () => {
    expect(agruparPorDia([], '2025-01-21', 'es-CO', TEXTOS)).toEqual([]);
  });

  it('respeta el idioma', () => {
    expect(etiquetaDeDia('2025-01-21', '2025-01-21', 'en-US', { hoy: 'Today', ayer: 'Yesterday' })).toBe(
      'Today · January 21',
    );
  });
});
