import type { Account } from '@core/state';
import type { Fila, Lote } from '../borrador';

export interface FilaDeExtracto {
  readonly fecha: string;
  readonly descripcion: string;
  readonly importe: number;
  readonly ocurrencia: number;
}

export type CuentaDeExtracto = Pick<
  Account,
  'id' | 'name' | 'type' | 'currency' | 'limit' | 'cutDay' | 'dueDay' | 'annualRate'
>;

export type MotivoSinLote = 'sin-filas' | 'abono-sin-origen' | 'tarjeta-incompleta';

export type LoteDesdeExtracto =
  | { readonly tipo: 'lote'; readonly lote: Lote; readonly colecciones: string[] }
  | { readonly tipo: 'no-representable'; readonly motivo: MotivoSinLote };

export function loteDesdeExtracto(filas: readonly FilaDeExtracto[], cuenta: CuentaDeExtracto): LoteDesdeExtracto {
  const esTarjeta = cuenta.type === 'credit';
  if (!filas.length) return sinLote('sin-filas');
  if (esTarjeta && filas.some((fila) => fila.importe > 0)) return sinLote('abono-sin-origen');
  if (esTarjeta && !(cuenta.limit && cuenta.cutDay && cuenta.dueDay)) return sinLote('tarjeta-incompleta');

  const coleccion = esTarjeta ? 'cards' : 'accounts';
  const datos = {
    schemaVersion: 1,
    [coleccion]: [esTarjeta ? tarjetaVinculada(cuenta) : cuentaVinculada(cuenta)],
    movements: filas.map((fila) => movimiento(fila, cuenta)),
  };
  return { tipo: 'lote', lote: { modo: 'archivo', datos }, colecciones: [coleccion, 'movements'] };
}

const sinLote = (motivo: MotivoSinLote): LoteDesdeExtracto => ({ tipo: 'no-representable', motivo });

const vinculo = (cuenta: CuentaDeExtracto) => 'vinculo:' + cuenta.id;

function cuentaVinculada(cuenta: CuentaDeExtracto): Fila {
  return {
    ref: vinculo(cuenta),
    name: cuenta.name,
    currency: cuenta.currency,
    kind: cuenta.type[0].toUpperCase() + cuenta.type.slice(1),
  };
}

function tarjetaVinculada(cuenta: CuentaDeExtracto): Fila {
  return {
    ref: vinculo(cuenta),
    name: cuenta.name,
    currency: cuenta.currency,
    creditLimit: cuenta.limit,
    statementDay: cuenta.cutDay,
    paymentDueDay: cuenta.dueDay,
    purchaseApr: (cuenta.annualRate ?? 0) / 100,
  };
}

function movimiento(fila: FilaDeExtracto, cuenta: CuentaDeExtracto): Fila {
  const esIngreso = fila.importe > 0;
  const esTarjeta = cuenta.type === 'credit';
  return {
    ref: referencia(fila, cuenta),
    date: fila.fecha,
    kind: esIngreso ? 'Income' : esTarjeta ? 'CardPurchase' : 'Expense',
    effect: esIngreso ? 'Income' : 'Expense',
    flow: esIngreso ? 'Inflow' : 'Outflow',
    amount: String(Math.abs(fila.importe)),
    currency: cuenta.currency,
    ...(fila.descripcion ? { description: fila.descripcion } : {}),
    ...(esTarjeta ? { cardRef: vinculo(cuenta) } : { accountRef: vinculo(cuenta) }),
  };
}

function referencia(fila: FilaDeExtracto, cuenta: CuentaDeExtracto): string {
  const semilla = `${cuenta.id}|${fila.fecha}|${fila.importe}|${fila.descripcion}|${fila.ocurrencia}`;
  let hash = 5381;
  for (let i = 0; i < semilla.length; i++) hash = (hash * 33) ^ semilla.charCodeAt(i);
  return 'extracto-' + (hash >>> 0).toString(36);
}
