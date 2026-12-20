import type { Movement } from '@core/state';
import { esGasto, montoDeGasto } from '@core/state';
import { addMonthsToIso, monthRange } from '@core/utils/dates';
import { resumenDeMovimientos } from '@shared/resumen-del-periodo';
import type { Rango } from '@shared/historia';

export type ModoDeComparacion = 'ninguna' | 'anterior' | 'anioAnterior' | 'personalizado';

export interface VariacionDeReporte {
  readonly actual: number;
  readonly anterior: number;
  readonly diferencia: number;
  /** Porcentaje de cambio, no fracción. Sin base distinta de cero no hay porcentaje. */
  readonly porcentaje: number | null;
}

export interface CambioDeCategoria extends VariacionDeReporte {
  readonly id: string | null;
  readonly nombre: string;
}

export interface ComparacionDeReporte {
  readonly estado: 'cargando' | 'incompleta' | 'error' | 'lista';
  readonly periodo: Rango;
  readonly ingresos: VariacionDeReporte | null;
  readonly gastos: VariacionDeReporte | null;
  readonly neto: VariacionDeReporte | null;
  readonly categorias: readonly CambioDeCategoria[];
  readonly recurrente: VariacionDeReporte | null;
  readonly sinVinculo: VariacionDeReporte | null;
  readonly recurrencias: readonly import('./gasto-recurrente-del-reporte').CambioDeRecurrencia[];
  readonly mesesDeRecurrencias: readonly import('./gasto-recurrente-del-reporte').MesDeRecurrencias[];
}

export function rangoDeComparacion(
  rango: Rango,
  meses: number,
  modo: ModoDeComparacion,
  mesCerrado = false,
): Rango | null {
  if (modo === 'ninguna' || modo === 'personalizado') return null;
  // Desplazar ambos límites conserva el corte parcial del mes final; no se compara contra días futuros.
  const desplazamiento = modo === 'anioAnterior' ? -12 : -meses;
  const fin = addMonthsToIso(rango.end, desplazamiento);
  return {
    start: addMonthsToIso(rango.start, desplazamiento),
    end: mesCerrado ? monthRange(fin.slice(0, 7)).end : fin,
  };
}

export function variacionDeReporte(actual: number, anterior: number): VariacionDeReporte {
  const diferencia = actual - anterior;
  return { actual, anterior, diferencia, porcentaje: anterior === 0 ? null : (diferencia / Math.abs(anterior)) * 100 };
}

interface GastoDeCategoria {
  readonly id: string | null;
  readonly nombre: string;
  readonly monto: number;
}

export function datosParaComparar(
  movimientos: readonly Movement[],
  periodo: Rango,
  idDeCategoria: (movimiento: Movement) => string | null = () => null,
  sinCategoria = '',
) {
  const resumen = resumenDeMovimientos(movimientos, periodo, {}, () => undefined);
  const categorias = new Map<string, GastoDeCategoria>();
  for (const movimiento of resumen.economicos ?? []) {
    if (!esGasto(movimiento)) continue;
    const id = idDeCategoria(movimiento);
    const nombre = movimiento.category || sinCategoria;
    const clave = id ? 'id:' + id : 'nombre:' + nombre;
    categorias.set(clave, { id, nombre, monto: (categorias.get(clave)?.monto ?? 0) + montoDeGasto(movimiento) });
  }
  return { ingreso: resumen.ingreso, gasto: resumen.gasto, neto: resumen.neto, categorias };
}

export function cambiosDeCategorias(
  actuales: ReadonlyMap<string, GastoDeCategoria>,
  anteriores: ReadonlyMap<string, GastoDeCategoria>,
): readonly CambioDeCategoria[] {
  return [...new Set([...actuales.keys(), ...anteriores.keys()])]
    .map((clave) => {
      const actual = actuales.get(clave);
      const anterior = anteriores.get(clave);
      return {
        id: actual?.id ?? anterior?.id ?? null,
        nombre: actual?.nombre ?? anterior?.nombre ?? '',
        ...variacionDeReporte(actual?.monto ?? 0, anterior?.monto ?? 0),
      };
    })
    .filter((cambio) => cambio.diferencia !== 0)
    .sort((a, b) => Math.abs(b.diferencia) - Math.abs(a.diferencia) || a.nombre.localeCompare(b.nombre));
}
