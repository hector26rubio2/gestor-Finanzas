import type { IconName } from '@ui/icon';

export interface PresentacionDeOperacion {
  readonly clave: string;
  readonly icono: IconName;
  readonly signo: '+' | '−';
  readonly claseDeImporte: string;
  readonly tinte: string;
}

const SUBE = { signo: '+', claseDeImporte: 'text-success', tinte: 'bg-success-soft text-success' } as const;
const BAJA = { signo: '−', claseDeImporte: 'text-destructive', tinte: 'bg-danger-soft text-destructive' } as const;

const OPERACIONES: Readonly<Record<number, PresentacionDeOperacion>> = {
  1: { clave: 'contribution', icono: 'arrowDown', ...SUBE },
  2: { clave: 'withdrawal', icono: 'arrowUp', ...BAJA },
  3: { clave: 'buy', icono: 'plus', ...SUBE },
  4: { clave: 'sell', icono: 'cash', ...BAJA },
  5: { clave: 'dividend', icono: 'percent', ...SUBE },
  6: { clave: 'fee', icono: 'tag', ...BAJA },
};

export const presentacionDeOperacion = (tipo: number): PresentacionDeOperacion => OPERACIONES[tipo] ?? OPERACIONES[1];

export interface PresentacionDeValorizacion {
  readonly clave: string;
  readonly icono: IconName;
}

const VALORIZACIONES: Readonly<Record<number, PresentacionDeValorizacion>> = {
  1: { clave: 'marketPrice', icono: 'trendUp' },
  2: { clave: 'statement', icono: 'list' },
  3: { clave: 'manual', icono: 'edit' },
};

export const presentacionDeValorizacion = (fuente: number): PresentacionDeValorizacion =>
  VALORIZACIONES[fuente] ?? VALORIZACIONES[3];
