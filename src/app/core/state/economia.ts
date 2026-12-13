import type { Movement } from './view-model';

export type EfectoEconomico = NonNullable<Movement['effect']>;

export function efectoDe(movimiento: Movement): EfectoEconomico {
  if (movimiento.effect) return movimiento.effect;
  if (movimiento.movementSubtype || movimiento.kind === 'payment') return 'neutral';
  return movimiento.kind;
}

export const esGasto = (movimiento: Movement): boolean => efectoDe(movimiento) === 'expense';

export const esIngreso = (movimiento: Movement): boolean => efectoDe(movimiento) === 'income';

export const esEconomico = (movimiento: Movement): boolean => efectoDe(movimiento) !== 'neutral';

export const montoDeGasto = (movimiento: Movement): number => (esGasto(movimiento) ? -movimiento.amount : 0);

export const montoDeIngreso = (movimiento: Movement): number => (esIngreso(movimiento) ? movimiento.amount : 0);

export function totalDeGastos(movimientos: readonly Movement[]): number {
  return movimientos.reduce((total, movimiento) => total + montoDeGasto(movimiento), 0);
}

export function totalDeIngresos(movimientos: readonly Movement[]): number {
  return movimientos.reduce((total, movimiento) => total + montoDeIngreso(movimiento), 0);
}

export type FlujoDeCaja = 'entra' | 'sale' | 'ninguno';

export type TonoDeMovimiento = 'ingreso' | 'gasto' | 'neutro';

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

const SIGNO_DE_TONO: Readonly<Record<TonoDeMovimiento, MontoConSigno['signo']>> = {
  ingreso: '+',
  gasto: '−',
  neutro: '',
};

const CLASE_DE_TONO: Readonly<Record<TonoDeMovimiento, string>> = {
  ingreso: 'text-success',
  gasto: 'text-destructive',
  neutro: 'text-foreground',
};

export const claseDeTono = (tono: TonoDeMovimiento): string => CLASE_DE_TONO[tono];

export const signoDeTono = (tono: TonoDeMovimiento): MontoConSigno['signo'] => SIGNO_DE_TONO[tono];

export function flujoDe(movimiento: Pick<Movement, 'amount'>): FlujoDeCaja {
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
  const signo = SIGNO_DE_TONO[tono];
  return { texto: `${signo}${formatear(Math.abs(movimiento.amount))}`, signo, tono, clase: CLASE_DE_TONO[tono] };
}

export function claseDeMonto(movimiento: Movement, segun: 'efecto' | 'flujo' = 'efecto'): string {
  return montoConSigno(movimiento, String, segun).clase;
}

export const claseDeFlujo = (movimiento: Movement): string => claseDeMonto(movimiento, 'flujo');
