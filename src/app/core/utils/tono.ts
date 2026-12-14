export type TonoDeMovimiento = 'ingreso' | 'gasto' | 'neutro';

export type SignoDeMonto = '+' | '−' | '';

const SIGNO_DE_TONO: Readonly<Record<TonoDeMovimiento, SignoDeMonto>> = {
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

export const signoDeTono = (tono: TonoDeMovimiento): SignoDeMonto => SIGNO_DE_TONO[tono];
