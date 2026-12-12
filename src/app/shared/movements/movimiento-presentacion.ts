import { Movement, esGasto, esIngreso } from '@core/state';
import type { TipoDeImporte } from '@ui/fila-movimiento';

export type ClaseDeMovimiento = 'ingreso' | 'gasto' | 'transferencia' | 'pago' | 'prestamo';

export interface PresentacionDeClase {
  icono: string;
  tono: string;
}

const PRESENTACION: Readonly<Record<ClaseDeMovimiento, PresentacionDeClase>> = {
  ingreso: { icono: 'arrowDown', tono: 'bg-success-soft text-success' },
  gasto: { icono: 'arrowUp', tono: 'bg-danger-soft text-destructive' },
  transferencia: { icono: 'movements', tono: 'bg-info-soft text-primary' },
  pago: { icono: 'accounts', tono: 'bg-warning-soft text-warning' },
  prestamo: { icono: 'cash', tono: 'bg-info-soft text-primary' },
};

export function claseDeMovimiento(movimiento: Movement): ClaseDeMovimiento {
  if (movimiento.movementSubtype === 'transfer') return 'transferencia';
  if (movimiento.movementSubtype === 'advance' || movimiento.loanRole) return 'prestamo';
  if (movimiento.kind === 'payment') return 'pago';
  const tipo = tipoDeMovimiento(movimiento);
  if (tipo === 'gasto') return 'gasto';
  return tipo === 'ingreso' ? 'ingreso' : 'transferencia';
}

export function tipoDeMovimiento(movimiento: Movement): TipoDeImporte {
  if (movimiento.movementSubtype === 'transfer') return 'neutro';
  if (esGasto(movimiento)) return 'gasto';
  if (esIngreso(movimiento) || movimiento.amount > 0) return 'ingreso';
  return 'neutro';
}

export const presentacionDeClase = (clase: ClaseDeMovimiento): PresentacionDeClase => PRESENTACION[clase];

export function subtituloDeMovimiento(
  movimiento: Pick<Movement, 'category' | 'person'>,
  cuenta: string,
  categoriaConocida: boolean,
): string {
  const partes = [categoriaConocida ? movimiento.category : '', cuenta, movimiento.person ?? ''];
  return partes.filter((parte) => parte.trim() !== '').join(' · ');
}

export function netoDelDia(movimientos: readonly Movement[]): number {
  return movimientos.reduce((total, movimiento) => {
    const tipo = tipoDeMovimiento(movimiento);
    if (tipo === 'ingreso') return total + Math.abs(movimiento.amount);
    if (tipo === 'gasto') return total - Math.abs(movimiento.amount);
    return total;
  }, 0);
}

export function tipoDeNeto(neto: number): TipoDeImporte {
  if (neto > 0) return 'ingreso';
  if (neto < 0) return 'gasto';
  return 'neutro';
}

const COLOR_DE_IMPORTE: Readonly<Record<TipoDeImporte, string>> = {
  ingreso: 'text-success',
  gasto: 'text-destructive',
  neutro: 'text-foreground',
};

export const colorDeImporte = (tipo: TipoDeImporte): string => COLOR_DE_IMPORTE[tipo];
