export const ACCESOS_DE_LA_BARRA = ['dashboard', 'movements', 'accounts'] as const;

export interface ComposicionDeBarra<T> {
  accesos: T[];
  resto: T[];
}

export function composicionBarraMovil<T extends { path: string }>(permitidas: readonly T[]): ComposicionDeBarra<T> {
  const accesos = ACCESOS_DE_LA_BARRA.map((path) => permitidas.find((seccion) => seccion.path === path)).filter(
    (seccion): seccion is T => seccion !== undefined,
  );
  const resto = permitidas.filter((seccion) => !accesos.includes(seccion));
  return { accesos, resto };
}
