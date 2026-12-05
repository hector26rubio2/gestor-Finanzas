import { aPeriodoDeMovimientos, type SeleccionDePeriodo } from '@ui/selector-periodo/periodo';

export interface RangoDeFechas {
  desde: string;
  hasta: string;
}

export function rangoDeFechasDe(seleccion: SeleccionDePeriodo): RangoDeFechas | null {
  if (aPeriodoDeMovimientos(seleccion) !== null) return null;
  return { desde: seleccion.desde, hasta: seleccion.hasta };
}

export function periodoQueCubre(rango: RangoDeFechas): string {
  if (rango.desde.slice(0, 7) === rango.hasta.slice(0, 7)) return rango.desde.slice(0, 7);
  if (rango.desde.slice(0, 4) === rango.hasta.slice(0, 4)) return rango.desde.slice(0, 4);
  return 'all';
}

export function filtrarPorFechas<T extends { raw: { date: string } }>(
  filas: readonly T[],
  rango: RangoDeFechas | null,
): T[] {
  if (!rango) return [...filas];
  return filas.filter((fila) => fila.raw.date >= rango.desde && fila.raw.date <= rango.hasta);
}
