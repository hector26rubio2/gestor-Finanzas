export const FILAS_VISIBLES_EN_MOVIL = 6;

export function filasVisibles<T>(
  filas: readonly T[],
  expandida: boolean,
  maximo = FILAS_VISIBLES_EN_MOVIL,
): readonly T[] {
  return expandida ? filas : filas.slice(0, maximo);
}

export function filasOcultas(total: number, expandida: boolean, maximo = FILAS_VISIBLES_EN_MOVIL): number {
  return expandida ? 0 : Math.max(0, total - maximo);
}
