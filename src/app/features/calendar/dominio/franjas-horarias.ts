export interface ConFechaYRegistro {
  date: string;
  hora?: string;
  registradoEl?: string;
}

export interface FranjasDelDia<T> {
  sinHora: T[];
  porHora: Map<number, T[]>;
}

function fechaLocalIso(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

export function horaLocalDe(movimiento: ConFechaYRegistro): number | null {
  if (movimiento.hora) {
    const propia = /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/.exec(movimiento.hora);
    return propia ? Number(propia[1]) : null;
  }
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

export function horasVisibles(): number[] {
  return Array.from({ length: 24 }, (_, hora) => hora);
}
