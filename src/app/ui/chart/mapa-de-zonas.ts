export const MAPA_DE_ZONAS = 'fin-zonas';

export const ZONAS_DEL_MAPA: readonly string[] = Array.from(
  { length: 12 },
  (_, indice) => `z${String(indice + 1).padStart(2, '0')}`,
);
