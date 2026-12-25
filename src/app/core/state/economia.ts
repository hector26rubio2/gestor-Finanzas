import { signoDeTono, claseDeTono, type TonoDeMovimiento } from '@core/utils/tono';
import type { Movement } from '../modelo/view-model';

export { claseDeTono, signoDeTono, type TonoDeMovimiento } from '@core/utils/tono';

export type EfectoEconomico = NonNullable<Movement['effect']>;

export function efectoDe(movimiento: Movement): EfectoEconomico {
  if (movimiento.effect) return movimiento.effect;
  if (movimiento.movementSubtype || movimiento.kind === 'payment') return 'neutral';
  return movimiento.kind;
}

export const esGasto = (movimiento: Movement): boolean => efectoDe(movimiento) === 'expense';

export const esIngreso = (movimiento: Movement): boolean => efectoDe(movimiento) === 'income';

export const esEconomico = (movimiento: Movement): boolean => efectoDe(movimiento) !== 'neutral';

export function montoDeGasto(movimiento: Movement): number {
  if (movimiento.anulado || !esGasto(movimiento)) return 0;
  const ajeno = movimiento.parteAjena ?? 0;
  return -movimiento.amount - (movimiento.amount < 0 ? ajeno : -ajeno);
}

export const montoDeIngreso = (movimiento: Movement): number =>
  !movimiento.anulado && esIngreso(movimiento) ? movimiento.amount : 0;

export function totalDeGastos(movimientos: readonly Movement[]): number {
  return movimientos.reduce((total, movimiento) => total + montoDeGasto(movimiento), 0);
}

export function totalDeIngresos(movimientos: readonly Movement[]): number {
  return movimientos.reduce((total, movimiento) => total + montoDeIngreso(movimiento), 0);
}

export type FlujoDeCaja = 'entra' | 'sale' | 'ninguno';

export interface ClasificacionDeMovimiento {
  efecto: EfectoEconomico;
  flujo: FlujoDeCaja;
  tono: TonoDeMovimiento;
}

export interface MontoConSigno {
  texto: string;
  signo: '+' | '−' | '';
  tono: TonoDeMovimiento;
  clase: string;
}

const TONO_DE_EFECTO: Readonly<Record<EfectoEconomico, TonoDeMovimiento>> = {
  income: 'ingreso',
  expense: 'gasto',
  neutral: 'neutro',
};

const TONO_DE_FLUJO: Readonly<Record<FlujoDeCaja, TonoDeMovimiento>> = {
  entra: 'ingreso',
  sale: 'gasto',
  ninguno: 'neutro',
};

export function flujoDe(movimiento: Pick<Movement, 'amount' | 'sinFlujo'>): FlujoDeCaja {
  if (movimiento.sinFlujo) return 'ninguno';
  if (movimiento.amount > 0) return 'entra';
  return movimiento.amount < 0 ? 'sale' : 'ninguno';
}

export function clasificar(movimiento: Movement): ClasificacionDeMovimiento {
  const efecto = efectoDe(movimiento);
  return { efecto, flujo: flujoDe(movimiento), tono: TONO_DE_EFECTO[efecto] };
}

export function montoConSigno(
  movimiento: Movement,
  formatear: (valor: number) => string,
  segun: 'efecto' | 'flujo' = 'efecto',
): MontoConSigno {
  const clasificacion = clasificar(movimiento);
  const tono = segun === 'efecto' ? clasificacion.tono : TONO_DE_FLUJO[clasificacion.flujo];
  const signo = signoDeTono(tono);
  return { texto: `${signo}${formatear(Math.abs(movimiento.amount))}`, signo, tono, clase: claseDeTono(tono) };
}

export function claseDeMonto(movimiento: Movement, segun: 'efecto' | 'flujo' = 'efecto'): string {
  return montoConSigno(movimiento, String, segun).clase;
}

export const claseDeFlujo = (movimiento: Movement): string => claseDeMonto(movimiento, 'flujo');
