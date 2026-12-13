import type { Movement } from '@core/state';
import { categoriasFrecuentes } from '@features/movements/dominio/filtros-de-lista';

export const CATEGORIAS_EN_ATAJO = 7;

export function categoriasDeAtajo(
  disponibles: readonly string[],
  movimientos: readonly Movement[],
  kind: string,
  seleccionada: string,
  limite: number = CATEGORIAS_EN_ATAJO,
): string[] {
  const delTipo = movimientos.filter((movimiento) => movimiento.kind === kind);
  const frecuentes = categoriasFrecuentes(delTipo, disponibles.length).filter((nombre) => disponibles.includes(nombre));
  const resto = disponibles.filter((nombre) => !frecuentes.includes(nombre));
  const lista = [...frecuentes, ...resto].slice(0, limite);
  if (seleccionada && disponibles.includes(seleccionada) && !lista.includes(seleccionada) && lista.length > 0) {
    lista[lista.length - 1] = seleccionada;
  }
  return lista;
}
