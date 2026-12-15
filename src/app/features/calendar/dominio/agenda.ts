import { type ClaseDeMovimiento, type PresentacionDeClase, presentacionDeClase } from '@shared/movements';

export type TipoDeEntradaDeAgenda = 'recurrente' | 'vencimiento' | 'cuota' | 'movimiento';

const PESO_DEL_TIPO: Readonly<Record<TipoDeEntradaDeAgenda, number>> = {
  recurrente: 0,
  vencimiento: 1,
  cuota: 2,
  movimiento: 3,
};

export function ordenarAgenda<E extends { tipo: TipoDeEntradaDeAgenda; fecha: string }>(entradas: readonly E[]): E[] {
  return [...entradas].sort((a, b) => a.fecha.localeCompare(b.fecha) || PESO_DEL_TIPO[a.tipo] - PESO_DEL_TIPO[b.tipo]);
}

const PRESENTACION_DE_RECURRENTE: PresentacionDeClase = { icono: 'repeat', tono: 'bg-info-soft text-primary' };
const PRESENTACION_DE_CUOTA: PresentacionDeClase = { icono: 'people', tono: 'bg-info-soft text-primary' };

export function presentacionDeEntrada(
  tipo: TipoDeEntradaDeAgenda,
  clase: ClaseDeMovimiento = 'transferencia',
): PresentacionDeClase {
  if (tipo === 'recurrente') return PRESENTACION_DE_RECURRENTE;
  if (tipo === 'cuota') return PRESENTACION_DE_CUOTA;
  return presentacionDeClase(tipo === 'vencimiento' ? 'pago' : clase);
}
