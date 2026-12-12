import type { IconName } from '@ui/icon';

export type TonoDeVariacion = 'sube' | 'baja' | 'neutro';

export interface VariacionDeInversion {
  readonly tono: TonoDeVariacion;
  readonly icono: Extract<IconName, 'arrowUp' | 'arrowDown'> | null;
  readonly clase: string;
}

const NEUTRO: VariacionDeInversion = { tono: 'neutro', icono: null, clase: 'text-muted-foreground' };

export function variacionDeInversion(valor: number, costo: number, sinValoracion = false): VariacionDeInversion {
  if (sinValoracion || costo === 0 || valor === costo) return NEUTRO;
  return valor > costo
    ? { tono: 'sube', icono: 'arrowUp', clase: 'text-success' }
    : { tono: 'baja', icono: 'arrowDown', clase: 'text-destructive' };
}
