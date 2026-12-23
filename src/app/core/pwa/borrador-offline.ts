import type { CreateMovementBody } from '@core/api/ledger.api';
import { CashFlow, EconomicEffect, MovementKind } from '@core/utils/movement-kinds';

export interface CuentaParaBorradorOffline {
  readonly id: string;
  readonly nombre: string;
}
export interface CatalogoBorradoresOffline {
  readonly monedaBase: string;
  readonly decimales: number;
  readonly cuentas: readonly CuentaParaBorradorOffline[];
}
export type EstadoBorradorOffline = 'pendiente' | 'confirmado' | 'rechazado';
export type MotivoRechazoOffline = 'cuenta' | 'conflicto' | 'datos';
export interface BorradorOffline {
  readonly id: string;
  readonly cuerpo: CreateMovementBody;
  readonly estado: EstadoBorradorOffline;
  readonly movimientoId?: string;
  readonly motivo?: MotivoRechazoOffline;
}
export interface IntencionBorradorOffline {
  readonly tipo: 'ingreso' | 'gasto';
  readonly cuentaId: string;
  readonly fecha: string;
  readonly importe: string;
  readonly descripcion: string;
}

const CERO = '00000000-0000-0000-0000-000000000000';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CLAVE = /^offline-v1:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MONEDA = /^[A-Z]{3}$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const IMPORTE = /^(?:0|[1-9]\d{0,19})(?:\.\d{1,8})?$/;

function fechaValida(fecha: string): boolean {
  if (!FECHA.test(fecha)) return false;
  const dia = new Date(fecha + 'T00:00:00Z');
  return Number.isFinite(dia.valueOf()) && dia.toISOString().slice(0, 10) === fecha;
}
function importeValido(importe: string, decimales: number): boolean {
  return IMPORTE.test(importe) && /[1-9]/.test(importe) && (importe.split('.')[1]?.length ?? 0) <= decimales;
}
function soloClaves(dato: object, claves: readonly string[]): boolean {
  return Object.keys(dato).every((clave) => claves.includes(clave));
}

export function validarCatalogoBorradores(valor: unknown): valor is CatalogoBorradoresOffline {
  if (!valor || typeof valor !== 'object') return false;
  const c = valor as CatalogoBorradoresOffline;
  return (
    typeof c.monedaBase === 'string' &&
    MONEDA.test(c.monedaBase) &&
    Number.isInteger(c.decimales) &&
    c.decimales >= 0 &&
    c.decimales <= 8 &&
    Array.isArray(c.cuentas) &&
    c.cuentas.length <= 500 &&
    c.cuentas.every(
      (cuenta) =>
        !!cuenta &&
        typeof cuenta.id === 'string' &&
        UUID.test(cuenta.id) &&
        cuenta.id !== CERO &&
        typeof cuenta.nombre === 'string' &&
        cuenta.nombre.length <= 300,
    )
  );
}

/** Solo la forma canónica de un ingreso/gasto en efectivo/cuenta; nunca otro flujo o moneda. */
export function validarBorradorOffline(valor: unknown): valor is BorradorOffline {
  if (!valor || typeof valor !== 'object') return false;
  const b = valor as BorradorOffline;
  const c = b.cuerpo;
  if (
    typeof b.id !== 'string' ||
    !CLAVE.test(b.id) ||
    b.id === 'offline-v1:' + CERO ||
    !soloClaves(b, ['id', 'cuerpo', 'estado', 'movimientoId', 'motivo']) ||
    !c ||
    c.idempotencyKey !== b.id ||
    !soloClaves(c, ['date', 'kind', 'effect', 'flow', 'amount', 'links', 'description', 'idempotencyKey']) ||
    !fechaValida(c.date) ||
    !c.links ||
    !soloClaves(c.links, ['account']) ||
    !UUID.test(c.links.account ?? '') ||
    !c.amount ||
    !soloClaves(c.amount, ['amount', 'currency']) ||
    !MONEDA.test(c.amount.currency) ||
    typeof c.amount.amount !== 'string' ||
    !importeValido(c.amount.amount, 8) ||
    typeof c.description !== 'string' ||
    !c.description.trim() ||
    c.description.length > 500
  )
    return false;
  const ingreso = c.kind === MovementKind.income && c.effect === EconomicEffect.income && c.flow === CashFlow.inflow;
  const gasto = c.kind === MovementKind.expense && c.effect === EconomicEffect.expense && c.flow === CashFlow.outflow;
  if (!ingreso && !gasto) return false;
  switch (b.estado) {
    case 'pendiente':
      return b.movimientoId === undefined && b.motivo === undefined;
    case 'confirmado':
      return UUID.test(b.movimientoId ?? '') && b.motivo === undefined;
    case 'rechazado':
      return b.movimientoId === undefined && ['cuenta', 'conflicto', 'datos'].includes(b.motivo ?? '');
    default:
      return false;
  }
}

export function crearBorradorOffline(
  intencion: IntencionBorradorOffline,
  catalogo: CatalogoBorradoresOffline,
  hoy: string,
  uuid = crypto.randomUUID(),
): BorradorOffline {
  if (
    !validarCatalogoBorradores(catalogo) ||
    !UUID.test(uuid) ||
    uuid === CERO ||
    !fechaValida(intencion.fecha) ||
    intencion.fecha > hoy ||
    !['ingreso', 'gasto'].includes(intencion.tipo) ||
    !catalogo.cuentas.some((c) => c.id === intencion.cuentaId) ||
    !importeValido(intencion.importe, catalogo.decimales) ||
    !intencion.descripcion.trim() ||
    intencion.descripcion.trim().length > 500
  )
    throw new Error('offline.draft.invalid');
  const id = 'offline-v1:' + uuid;
  const ingreso = intencion.tipo === 'ingreso';
  return {
    id,
    estado: 'pendiente',
    cuerpo: {
      date: intencion.fecha,
      kind: ingreso ? MovementKind.income : MovementKind.expense,
      effect: ingreso ? EconomicEffect.income : EconomicEffect.expense,
      flow: ingreso ? CashFlow.inflow : CashFlow.outflow,
      amount: { amount: intencion.importe, currency: catalogo.monedaBase },
      links: { account: intencion.cuentaId },
      description: intencion.descripcion.trim(),
      idempotencyKey: id,
    },
  };
}
