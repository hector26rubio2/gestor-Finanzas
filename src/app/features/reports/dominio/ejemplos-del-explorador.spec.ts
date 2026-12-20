import { expect, it } from 'vitest';
import { VISUALES } from '@shared/graficas/catalogo';
import { EJEMPLOS_DEL_EXPLORADOR } from './ejemplos-del-explorador';
import { PLANTILLAS, VISTAS_INICIALES } from './vistas-iniciales';

it('ofrece exactamente un ejemplo compatible por tipo sin modificar las seis iniciales', () => {
  expect(EJEMPLOS_DEL_EXPLORADOR.map(({ config }) => config.tipo)).toEqual(VISUALES.map(({ tipo }) => tipo));
  expect(new Set(EJEMPLOS_DEL_EXPLORADOR.map(({ id }) => id)).size).toBe(VISUALES.length);
  expect(PLANTILLAS.find(({ id }) => id === 'ejemplosDeGraficas')?.vistas).toBe(EJEMPLOS_DEL_EXPLORADOR);
  expect(VISTAS_INICIALES).toHaveLength(6);
  expect(VISTAS_INICIALES.every(({ id }) => id.startsWith('inicial-'))).toBe(true);
  for (const [i, { config }] of EJEMPLOS_DEL_EXPLORADOR.entries()) {
    const definicion = VISUALES[i];
    if (definicion.dimensiones >= 1) expect(config.dimension).toBeDefined();
    if (definicion.dimensiones === 2) {
      expect(config.dimension2).toBeDefined();
      expect(config.dimension2).not.toBe(config.dimension);
    }
    if (definicion.usaMedida) expect(config.measure).toBeDefined();
    if (config.variant) expect(definicion.variantes).toContain(config.variant);
  }
});
