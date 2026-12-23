const PERIODO = /^\d{4}(-(0[1-9]|1[0-2]))?$/;
const RANGO = /^(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/;
const IDENTIFICADOR = /^[\w-]{1,64}$/;

export type EscalaDelTablero = 'day' | 'week' | 'month' | 'year';

function esFechaReal(iso: string): boolean {
  const fecha = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === iso;
}

function esRangoDeFechasValido(valor: string): boolean {
  const match = RANGO.exec(valor);
  return !!match && esFechaReal(match[1]) && esFechaReal(match[2]) && match[1] <= match[2];
}

export function esPeriodoValido(valor: string): boolean {
  return PERIODO.test(valor) || esRangoDeFechasValido(valor);
}

export function esCuentaValida(valor: string): boolean {
  return IDENTIFICADOR.test(valor);
}

export function periodoDeLaEscala(escala: EscalaDelTablero, { start, end }: { start: string; end: string }): string {
  if (escala === 'year') return start.slice(0, 4);
  if (escala === 'month') return start.slice(0, 7);
  return `${start}..${end}`;
}
