import { describe, expect, it } from 'vitest';
import { escalaDeIndicador, estadoDeIndicador, fraccionEnEscala, graficaDeIndicador } from './indicador-de-widget';

describe('indicador de un widget', () => {
  it('sin tope declarado deja un margen sobre el mayor entre valor y meta', () => {
    expect(escalaDeIndicador({ goalTarget: 80 }, 100)).toEqual({ min: 0, max: 125, meta: 80, valor: 100 });
    expect(escalaDeIndicador({ goalMin: 10, goalMax: 5 }, 0).max).toBe(13.75);
  });

  it.each([
    [10, 'critical'],
    [30, 'warning'],
    [50, 'good'],
  ])('con meta 50, el valor %i queda %s', (valor, estado) => {
    expect(estadoDeIndicador(escalaDeIndicador({ goalTarget: 50, goalMax: 100 }, valor))).toBe(estado);
  });

  it('acota la posición a la escala', () => {
    const escala = escalaDeIndicador({ goalMax: 100 }, 0);
    expect(fraccionEnEscala(escala, -5)).toBe(0);
    expect(fraccionEnEscala(escala, 250)).toBe(1);
  });

  it('pinta la aguja en la meta y el progreso en el valor', () => {
    const palette = {
      danger: '#ff0000',
      warn: '#ffaa00',
      success: '#00ff00',
      surface: '#ffffff',
      muted: '#888888',
      text: '#000000',
    } as Parameters<typeof graficaDeIndicador>[1]['palette'];
    const grafica = graficaDeIndicador(escalaDeIndicador({ goalTarget: 50, goalMax: 100 }, 30), {
      palette,
      colorDeEstado: palette.warn,
      etiquetaDeMeta: 'Meta 50',
      formatear: String,
    });
    const [progreso, aguja] = grafica.series as { data: { value: number }[] }[];
    expect(progreso.data[0].value).toBe(30);
    expect(aguja.data[0].value).toBe(50);
  });
});
