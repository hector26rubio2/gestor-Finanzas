import { esGasto, esIngreso, type Movement } from '@core/state';

export type TipoDeObligacion = 'tarjeta' | 'recurrente' | 'movimiento';
export type EstadoDeObligacion = 'vencida' | 'pendiente' | 'programado';
export type PuntoDeDia = 'ingreso' | 'gasto' | 'tarjeta' | 'previsto';

export interface ConteoDeDia {
  ingresos: number;
  gastos: number;
  tarjetas: number;
  previstos: number;
}

export function conteoDeMovimientos(movimientos: readonly Movement[]): Pick<ConteoDeDia, 'ingresos' | 'gastos'> {
  return {
    ingresos: movimientos.filter(esIngreso).length,
    gastos: movimientos.filter(esGasto).length,
  };
}

export function estadoDeObligacion(fecha: string, hoy: string, tipo: TipoDeObligacion): EstadoDeObligacion {
  if (fecha < hoy) return 'vencida';
  if (tipo === 'tarjeta' || fecha === hoy) return 'pendiente';
  return 'programado';
}

export function puntosDelDia(conteo: ConteoDeDia): PuntoDeDia[] {
  const puntos: PuntoDeDia[] = [];
  if (conteo.ingresos > 0) puntos.push('ingreso');
  if (conteo.gastos > 0) puntos.push('gasto');
  if (conteo.tarjetas > 0) puntos.push('tarjeta');
  if (conteo.previstos > 0) puntos.push('previsto');
  return puntos;
}

export type PuntoMovil = 'movimiento' | 'vencimiento';

export interface ConteoMovilDeDia {
  movimientos: number;
  vencimientos: number;
}

export function puntosMovilesDelDia(conteo: ConteoMovilDeDia): PuntoMovil[] {
  const puntos: PuntoMovil[] = [];
  if (conteo.movimientos > 0) puntos.push('movimiento');
  if (conteo.vencimientos > 0) puntos.push('vencimiento');
  return puntos;
}
