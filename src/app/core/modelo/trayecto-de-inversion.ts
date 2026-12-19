import type { Movement } from './view-model';

export function trayectoDeInversion(movimiento: Movement, cuenta?: string, nombreDeInversion?: string) {
  const referencia = movimiento.movimientoDeInversion;
  if (!referencia) return null;
  const inversion = referencia.nombre ?? nombreDeInversion;
  return referencia.sentido === 'aporte'
    ? { origen: cuenta, destino: inversion }
    : { origen: inversion, destino: cuenta };
}
