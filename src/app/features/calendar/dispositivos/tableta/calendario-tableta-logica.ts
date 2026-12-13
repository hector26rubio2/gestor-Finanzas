import type { Movement } from '@core/state';

export interface ResumenDelDia {
  readonly ingresos: number;
  readonly gastos: number;
  readonly neto: number;
  readonly cantidad: number;
}

export function resumenDelDia(movimientos: readonly Pick<Movement, 'amount'>[]): ResumenDelDia {
  let ingresos = 0;
  let gastos = 0;
  for (const movimiento of movimientos) {
    if (movimiento.amount > 0) ingresos += movimiento.amount;
    else gastos += -movimiento.amount;
  }
  return { ingresos, gastos, neto: ingresos - gastos, cantidad: movimientos.length };
}

export function sinSemanasAjenas<T extends { current: boolean }>(dias: readonly T[], porSemana = 7): T[] {
  let fin = dias.length;
  while (fin > porSemana && !dias.slice(fin - porSemana, fin).some((dia) => dia.current)) fin -= porSemana;
  return dias.slice(0, fin);
}

export function cifraDeCelda(valor: number): string {
  const magnitud = Math.abs(valor);
  if (magnitud >= 1_000_000) return `${Math.round(magnitud / 100_000) / 10} M`;
  if (magnitud >= 1_000) return `${Math.round(magnitud / 1_000)} k`;
  return `${Math.round(magnitud)}`;
}

export interface DatosDeCelda {
  readonly dia: number;
  readonly ingresos: number;
  readonly gastos: number;
  readonly marca: string;
  readonly descripcion: string;
}

export function etiquetaDeCelda(datos: DatosDeCelda): string {
  const visible = [
    String(datos.dia),
    datos.ingresos ? `+${cifraDeCelda(datos.ingresos)}` : '',
    datos.gastos ? `−${cifraDeCelda(datos.gastos)}` : '',
    datos.marca,
  ]
    .filter(Boolean)
    .join(' ');
  return `${visible}. ${datos.descripcion}`;
}

export interface DatosDeProximoDia {
  readonly ingresos: number;
  readonly gastos: number;
  readonly marcas: readonly string[];
}

export interface ProximoDia extends DatosDeProximoDia {
  readonly iso: string;
}

function sumarDias(iso: string, dias: number): string {
  const fecha = new Date(`${iso}T00:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

export function proximosDias(
  desde: string,
  cantidad: number,
  datosDe: (iso: string) => DatosDeProximoDia,
): ProximoDia[] {
  return Array.from({ length: cantidad }, (_, indice) => {
    const iso = sumarDias(desde, indice);
    return { iso, ...datosDe(iso) };
  });
}
