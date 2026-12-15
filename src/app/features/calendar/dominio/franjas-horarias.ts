export interface ConFechaYRegistro {
  date: string;
  hora?: string;
  registradoEl?: string;
}

export interface FranjasDelDia<T> {
  sinHora: T[];
  porHora: Map<number, T[]>;
}

const PRIMERA_HORA_SIN_MOVIMIENTOS = 8;
const ULTIMA_HORA_SIN_MOVIMIENTOS = 18;
const MARGEN_DE_HORAS = 1;
const MINIMO_DE_HORAS = 8;

function fechaLocalIso(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

export function horaLocalDe(movimiento: ConFechaYRegistro): number | null {
  const propia = /^(\d{2}):\d{2}/.exec(movimiento.hora ?? '');
  if (propia) return Number(propia[1]);
  if (!movimiento.registradoEl) return null;
  const registro = new Date(movimiento.registradoEl);
  if (Number.isNaN(registro.getTime())) return null;
  return fechaLocalIso(registro) === movimiento.date ? registro.getHours() : null;
}

export function franjasDelDia<T extends ConFechaYRegistro>(movimientos: readonly T[]): FranjasDelDia<T> {
  const franjas: FranjasDelDia<T> = { sinHora: [], porHora: new Map() };
  for (const movimiento of movimientos) {
    const hora = horaLocalDe(movimiento);
    if (hora === null) franjas.sinHora.push(movimiento);
    else franjas.porHora.set(hora, [...(franjas.porHora.get(hora) ?? []), movimiento]);
  }
  return franjas;
}

export function horasVisibles(horasConMovimientos: readonly number[]): number[] {
  if (!horasConMovimientos.length) return rango(PRIMERA_HORA_SIN_MOVIMIENTOS, ULTIMA_HORA_SIN_MOVIMIENTOS);
  const primera = Math.max(0, Math.min(...horasConMovimientos) - MARGEN_DE_HORAS);
  const ultimaConMargen = Math.min(23, Math.max(...horasConMovimientos) + MARGEN_DE_HORAS);
  const ultima = Math.min(23, Math.max(ultimaConMargen, primera + MINIMO_DE_HORAS - 1));
  return rango(Math.max(0, Math.min(primera, ultima - MINIMO_DE_HORAS + 1)), ultima);
}

function rango(primera: number, ultima: number): number[] {
  return Array.from({ length: ultima - primera + 1 }, (_, indice) => primera + indice);
}
