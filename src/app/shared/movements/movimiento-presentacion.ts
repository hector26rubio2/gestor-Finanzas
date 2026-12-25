import { Movement, clasificar, claseDeTono, esGasto, montoDeGasto, signoDeTono } from '@core/state';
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

export function claseDeMovimiento(movimiento: Movement, clasificacion = clasificar(movimiento)): ClaseDeMovimiento {
  if (movimiento.movementSubtype === 'transfer') return 'transferencia';
  if (movimiento.movementSubtype === 'advance' || movimiento.loanRole) return 'prestamo';
  if (movimiento.kind === 'payment') return 'pago';
  const tipo = tipoDeMovimiento(movimiento, clasificacion);
  if (tipo === 'gasto') return 'gasto';
  return tipo === 'ingreso' ? 'ingreso' : 'transferencia';
}

export function tipoDeMovimiento(movimiento: Movement, { tono, flujo } = clasificar(movimiento)): TipoDeImporte {
  if (movimiento.sinFlujo || movimiento.movementSubtype === 'transfer') return 'neutro';
  if (tono !== 'neutro') return flujo === 'entra' ? 'ingreso' : flujo === 'sale' ? 'gasto' : 'neutro';
  return flujo === 'entra' ? 'ingreso' : 'neutro';
}

export function estadoDeMovimiento(movimiento: Movement): 'confirmed' | 'pending' | 'reversed' | 'reversal' {
  if (movimiento.esReverso) return 'reversal';
  return movimiento.anulado ? 'reversed' : movimiento.status;
}

export function signoVisibleDeMovimiento(movimiento: Movement): '+' | '−' | '' {
  if (movimiento.sinFlujo || movimiento.amount === 0) return '';
  return movimiento.amount > 0 ? '+' : '−';
}

export const presentacionDeClase = (clase: ClaseDeMovimiento): PresentacionDeClase => PRESENTACION[clase];

interface OpcionesDeFila {
  categoria?: { icon: string; color: string };
  formatearImporte: (valor: number) => string;
  cuenta?: string;
  // Cuentas distingue consumo/ingreso; el listado y los compactos también resaltan ciertas entradas de caja.
  importeSegun?: 'economia' | 'listado';
}

export function presentarFilaDeMovimiento(movimiento: Movement, opciones: OpcionesDeFila) {
  const { categoria, formatearImporte, cuenta = '', importeSegun = 'listado' } = opciones;
  const clasificacion = clasificar(movimiento);
  const categoriaConocida = categoria !== undefined;
  return {
    id: movimiento.id,
    date: movimiento.date,
    descripcion: movimiento.description,
    categoria: movimiento.category,
    subtitulo: subtituloDeMovimiento(movimiento, cuenta, categoriaConocida),
    icono: categoria?.icon ?? 'tag',
    color: categoria?.color ?? null,
    categoriaConocida,
    clase: claseDeMovimiento(movimiento, clasificacion),
    tipo:
      importeSegun === 'economia' && clasificacion.tono === 'neutro'
        ? 'neutro'
        : tipoDeMovimiento(movimiento, clasificacion),
    importe: formatearImporte(Math.abs(movimiento.amount)),
    efecto:
      movimiento.status === 'pending'
        ? 'pending'
        : movimiento.sinFlujo
          ? 'neutral'
          : clasificacion.flujo === 'sale'
            ? 'debit'
            : 'credit',
    flujo: clasificacion.flujo,
  } as const;
}

export function subtituloDeMovimiento(
  movimiento: Pick<Movement, 'category' | 'person'>,
  cuenta: string,
  categoriaConocida: boolean,
): string {
  const partes = [categoriaConocida ? movimiento.category : '', cuenta, movimiento.person ?? ''];
  return partes.filter((parte) => parte.trim() !== '').join(' · ');
}

const importePropio = (movimiento: Movement): number =>
  esGasto(movimiento) ? Math.abs(montoDeGasto(movimiento)) : Math.abs(movimiento.amount);

export function netoDelDia(movimientos: readonly Movement[]): number {
  return movimientos.reduce((total, movimiento) => {
    if (movimiento.anulado) return total;
    const tipo = tipoDeMovimiento(movimiento);
    if (tipo === 'ingreso') return total + importePropio(movimiento);
    if (tipo === 'gasto') return total - importePropio(movimiento);
    return total;
  }, 0);
}

export function tipoDeNeto(neto: number): TipoDeImporte {
  if (neto > 0) return 'ingreso';
  if (neto < 0) return 'gasto';
  return 'neutro';
}

export const colorDeImporte = claseDeTono;

export const signoDeNeto = (neto: number): string => signoDeTono(tipoDeNeto(neto));
