import { baseCurrency } from '@core/utils/money';
import type {
  IntencionDeCompraParaTercero,
  IntencionDeGasto,
  IntencionDeIngreso,
  IntencionDeMovimiento,
} from '@core/state/operacion/intencion';
import type { Movement, Person } from '@core/modelo/view-model';
import type { MovementFormModel } from './movement-form.fachada';

export interface ContextoDelFormulario {
  readonly moneda: string;
  readonly monedaBase?: string;
  readonly monedaDestino?: string;
  personaPorNombre(nombre: string): Person | undefined;
  movimiento(id: string): Movement | undefined;
}

function montoEnDolares(modelo: MovementFormModel) {
  return {
    monto: modelo.originalAmount,
    tasa: modelo.exchangeRate ?? 0,
    ...(modelo.exchangeRateExact ? { tasaExacta: modelo.exchangeRateExact } : {}),
  };
}

function cambianLosDolares(original: Movement, modelo: MovementFormModel): boolean {
  return original.originalAmount !== modelo.originalAmount || (original.exchangeRate ?? null) !== modelo.exchangeRate;
}

function datosDeCompra(modelo: MovementFormModel, contexto: ContextoDelFormulario) {
  return {
    fecha: modelo.date,
    ...(modelo.time ? { hora: modelo.time } : {}),
    descripcion: modelo.description,
    cuentaId: modelo.accountId,
    monto: contexto.moneda === 'USD' ? Number(modelo.originalAmount) * Number(modelo.exchangeRate) : modelo.amount,
    categoria: modelo.category,
    recurrente: modelo.recurring === 'true',
    ...(modelo.recurring === 'true' ? { frecuencia: modelo.recurrence } : {}),
    cuotas: modelo.installmentTotal,
    tasaDeCuota: modelo.installmentRate ?? undefined,
    balde: modelo.cardBucket,
    enDolares: contexto.moneda === 'USD' ? montoEnDolares(modelo) : undefined,
  };
}

function gastoOIngreso(
  modelo: MovementFormModel,
  contexto: ContextoDelFormulario,
): IntencionDeGasto | IntencionDeIngreso {
  const datos = datosDeCompra(modelo, contexto);
  if (modelo.kind !== 'income') return { tipo: 'gasto', ...datos };
  const recibido = modelo.operationType === 'received';
  const contraparte = recibido ? modelo.counterpartyId : contexto.personaPorNombre(modelo.person)?.id;
  return { tipo: 'ingreso', ...datos, contraparteId: contraparte || undefined, exigeContraparte: recibido };
}

function claseEfectiva(modelo: MovementFormModel): string {
  return modelo.operationType === 'transfer' || modelo.operationType === 'advance' ? modelo.operationType : modelo.kind;
}

function claseOriginal(original: Movement): string {
  return original.movementSubtype === 'transfer' || original.movementSubtype === 'advance'
    ? original.movementSubtype
    : original.kind;
}

function cambiaElRegistro(original: Movement, modelo: MovementFormModel, contexto: ContextoDelFormulario): boolean {
  return (
    original.date !== modelo.date ||
    original.accountId !== modelo.accountId ||
    claseOriginal(original) !== claseEfectiva(modelo) ||
    (contexto.moneda !== 'USD' && Math.abs(original.amount) !== modelo.amount) ||
    (original.installmentTotal ?? 1) !== (Number(modelo.installmentTotal) || 1) ||
    (original.originalCurrency ?? baseCurrency()) !== contexto.moneda ||
    (contexto.moneda === 'USD' && cambianLosDolares(original, modelo))
  );
}

function deEdicion(modelo: MovementFormModel, id: string, contexto: ContextoDelFormulario): IntencionDeMovimiento {
  const original = contexto.movimiento(id);
  if (!original?.movimientoDeInversion && (!original || cambiaElRegistro(original, modelo, contexto)))
    return { tipo: 'correccion', originalId: id, reemplazo: gastoOIngreso(modelo, contexto) };
  return { tipo: 'reclasificacion', movimientoId: id, categoria: modelo.category, descripcion: modelo.description };
}

export function intencionDelFormulario(
  modelo: MovementFormModel,
  contexto: ContextoDelFormulario,
): IntencionDeMovimiento {
  if (modelo.id) return deEdicion(modelo, modelo.id, contexto);
  const base = {
    ...(modelo.category ? { categoria: modelo.category } : {}),
    fecha: modelo.date,
    descripcion: modelo.description,
    monto: modelo.amount,
  };
  const requiereConversion = contexto.moneda !== (contexto.monedaBase ?? baseCurrency());
  const importeDeOperacion = requiereConversion
    ? { monto: modelo.originalAmount, tasa: modelo.exchangeRate ?? undefined, tasaExacta: modelo.exchangeRateExact }
    : { monto: modelo.amount };
  const conversion =
    contexto.monedaDestino && contexto.monedaDestino !== contexto.moneda
      ? {
          monedaDestino: contexto.monedaDestino,
          montoDestino: Number(modelo.conversionDestino?.['originalAmount']),
          tasaDestino: Number(modelo.conversionDestino?.['exchangeRate']) || undefined,
          tasaDestinoExacta: modelo.conversionDestino?.['exchangeRateExact'] as string | undefined,
        }
      : {};
  switch (modelo.operationType) {
    case 'transfer':
      return {
        tipo: 'transferencia',
        ...base,
        ...importeDeOperacion,
        ...conversion,
        origenId: modelo.accountId,
        destinoId: modelo.targetId,
      };
    case 'advance':
      return {
        tipo: 'avance',
        ...base,
        ...importeDeOperacion,
        ...conversion,
        moneda: contexto.moneda,
        tarjetaId: modelo.accountId,
        destinoId: modelo.targetId,
        cuotas: modelo.installmentTotal,
        tasaDeCuota: modelo.installmentRate ?? undefined,
      };
    case 'loan':
    case 'credit':
      return {
        tipo: 'prestamo',
        ...base,
        ...importeDeOperacion,
        moneda: contexto.moneda,
        sentido: modelo.kind === 'income' ? 'recibido' : 'otorgado',
        cuentaId: modelo.accountId,
        contraparteId: modelo.counterpartyId,
        producto: modelo.operationType === 'credit' ? modelo.loanProduct : undefined,
        tasaMensual: modelo.monthlyRate ?? undefined,
        ...(modelo.lateMonthlyRate == null ? {} : { tasaMoraMensual: modelo.lateMonthlyRate }),
        plazoMeses: modelo.termMonths,
        modoDeTarjeta: modelo.cardMode === 'cashAdvance' ? 'cashAdvance' : 'purchase',
      };
    case 'borrowedCard':
      return {
        tipo: 'tarjetaPrestada',
        ...base,
        ...importeDeOperacion,
        moneda: contexto.moneda,
        prestamistaId: modelo.counterpartyId,
        nombreDeTarjeta: modelo.borrowedCardName,
        plazoMeses: modelo.termMonths,
        tasaMensual: modelo.monthlyRate ?? undefined,
      };
    default:
      return normal(modelo, contexto);
  }
}

function normal(modelo: MovementFormModel, contexto: ContextoDelFormulario): IntencionDeMovimiento {
  if (modelo.kind === 'expense' && modelo.partes?.length) {
    return {
      tipo: 'compraParaTercero',
      ...datosDeCompra(modelo, contexto),
      terceroId: modelo.partes[0].personaId,
      partes: modelo.partes,
    };
  }
  const tercero = modelo.kind === 'income' ? undefined : contexto.personaPorNombre(modelo.person);
  if (!tercero) return gastoOIngreso(modelo, contexto);
  const paraTercero: IntencionDeCompraParaTercero = {
    tipo: 'compraParaTercero',
    ...datosDeCompra(modelo, contexto),
    terceroId: tercero.id,
  };
  return paraTercero;
}
