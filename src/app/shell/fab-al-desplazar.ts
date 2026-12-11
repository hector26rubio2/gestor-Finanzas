const UMBRAL_DE_DESPLAZAMIENTO = 8;

export function visibleTrasDesplazar(anterior: number, actual: number, visible: boolean): boolean {
  if (actual <= 0) return true;
  const diferencia = actual - anterior;
  if (diferencia > UMBRAL_DE_DESPLAZAMIENTO) return false;
  if (diferencia < -UMBRAL_DE_DESPLAZAMIENTO) return true;
  return visible;
}
