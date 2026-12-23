import type { ParteDeCompra, ConversionDeDestino } from './intencion';
import type {
  CreateCardPaymentBody,
  CreateCashAdvanceBody,
  CreateMovementBody,
  CreateTransferBody,
} from '@core/api/ledger.api';
import { CARD_BUCKET } from '@core/api/card-buckets';
import { LOAN_CARD_MODE, LOAN_PRODUCT, OBLIGATION_DIRECTION, type CreateLoanBody } from '@core/api/obligations.api';
import { SHARE_BASIS } from '@core/api/purchases.api';
import { FRECUENCIA_DE_RECURRENCIA, type CreateRecurrenceBody } from '@core/api/recurrences.api';
import { P } from '@core/modelo/permissions';
import type { OpcionesDeMapeo } from '@core/modelo/opciones-de-mapeo';
import { CashFlow, EconomicEffect, MovementKind } from '@core/utils/movement-kinds';
import { importeEnBaseMenor, textoDeTasa } from '@core/utils/money';
import { anualDesdeMensual } from '@core/utils/tasas';
import type { Account, Movement, Person } from '../../modelo/view-model';
import type {
  IntencionDeCompraParaTercero,
  IntencionDeGasto,
  IntencionDeIngreso,
  IntencionDeMovimiento,
  IntencionDePrestamo,
} from './intencion';

export interface EntornoDeOperacion {
  cuenta(id: string): Account | undefined;
  persona(id: string): Person | undefined;
  categoria(nombre: string): { readonly id: string } | undefined;
  movimiento(id: string): Movement | undefined;
  permite(permiso: string): boolean;
  readonly monedaBase: string;
  readonly hoy: string;
  nuevaClave(): string;
  claveDeOperacion(huella: string): string;
}

export type CodigoDeError =
  | 'sin_permiso'
  | 'monto_invalido'
  | 'monto_en_dolares_invalido'
  | 'fecha_futura'
  | 'cuenta_invalida'
  | 'destino_invalido'
  | 'contraparte_requerida'
  | 'tasa_invalida'
  | 'tasa_requerida'
  | 'plazo_requerido'
  | 'cartera_no_disponible'
  | 'tasa_de_cambio_invalida'
  | 'no_corregible'
  | 'movimiento_no_encontrado'
  | 'compra_con_tarjeta_prohibida'
  | 'transferencia_con_tarjeta'
  | 'avance_con_cuentas_invalidas'
  | 'pago_moneda_incompatible'
  | 'operacion_moneda_incompatible'
  | 'operacion_destino_monto'
  | 'operacion_destino_tasa'
  | 'operacion_conversion_no_cuadra'
  | 'recurrencia_no_disponible'
  | 'ingreso_en_tarjeta';

export const CLAVE_DE_ERROR: Readonly<Record<CodigoDeError, string>> = {
  sin_permiso: 'form.error.forbidden',
  monto_invalido: 'form.movement.error.amountPositive',
  monto_en_dolares_invalido: 'form.movement.error.originalAmountPositive',
  fecha_futura: 'form.movement.error.dateInFuture',
  cuenta_invalida: 'form.movement.error.accountInvalid',
  destino_invalido: 'form.movement.error.targetDifferent',
  contraparte_requerida: 'form.movement.error.counterpartyRequired',
  tasa_invalida: 'form.movement.error.rateInvalid',
  tasa_requerida: 'form.movement.error.creditRateRequired',
  plazo_requerido: 'form.movement.error.creditTermRequired',
  cartera_no_disponible: 'form.movement.error.balanceTransferUnavailable',
  tasa_de_cambio_invalida: 'form.movement.error.exchangeRatePositive',
  no_corregible: 'form.movement.error.operationNotCorrectable',
  movimiento_no_encontrado: 'form.movement.error.originalNotFound',
  compra_con_tarjeta_prohibida: 'form.movement.error.creditPurchaseForbidden',
  transferencia_con_tarjeta: 'form.movement.error.transferCreditForbidden',
  avance_con_cuentas_invalidas: 'form.movement.error.advanceAccountInvalid',
  recurrencia_no_disponible: 'form.movement.error.recurrenceUnavailable',
  ingreso_en_tarjeta: 'form.movement.error.incomeCreditForbidden',
  pago_moneda_incompatible: 'workspace.cardPayment.currencyMismatch',
  operacion_moneda_incompatible: 'form.movement.error.operationCurrencyMismatch',
  operacion_destino_monto: 'form.movement.error.originalAmountPositive',
  operacion_destino_tasa: 'form.movement.error.exchangeRatePositive',
  operacion_conversion_no_cuadra: 'form.movement.error.operationConversionMismatch',
};

export type { OpcionesDeMapeo } from '@core/modelo/opciones-de-mapeo';

export interface ErrorDeOperacion {
  readonly codigo: CodigoDeError;
}

export interface RepartoCompleto {
  readonly partes?: readonly ParteDeCompra[];
  readonly terceroId: string;
  readonly descripcion: string | null;
}

export type SolicitudDeOperacion =
  | {
      readonly via: 'movimiento';
      readonly cuerpo: CreateMovementBody;
      readonly recurrencia?: CreateRecurrenceBody;
      readonly presentacion: OpcionesDeMapeo;
    }
  | {
      readonly via: 'compraCompartida';
      readonly cuerpo: CreateMovementBody;
      readonly reparto: RepartoCompleto;
      readonly presentacion: OpcionesDeMapeo;
    }
  | {
      readonly via: 'correccion';
      readonly originalId: string;
      readonly cuerpo: CreateMovementBody;
      readonly presentacion: OpcionesDeMapeo;
    }
  | {
      readonly via: 'reclasificacion';
      readonly movimientoId: string;
      readonly cuerpo: { readonly category: string | null; readonly description: string | null };
      readonly presentacion: OpcionesDeMapeo;
    }
  | { readonly via: 'transferencia'; readonly cuerpo: CreateTransferBody }
  | { readonly via: 'avance'; readonly cuerpo: CreateCashAdvanceBody }
  | { readonly via: 'pagoDeTarjeta'; readonly cuerpo: CreateCardPaymentBody }
  | { readonly via: 'prestamo'; readonly cuerpo: CreateLoanBody; readonly presentacion: OpcionesDeMapeo }
  | { readonly via: 'tarjetaPrestada'; readonly cuerpo: CreateLoanBody };

export type ResultadoDeOperacion =
  | { readonly ok: true; readonly solicitud: SolicitudDeOperacion }
  | { readonly ok: false; readonly error: ErrorDeOperacion };

const fallo = (codigo: CodigoDeError): ResultadoDeOperacion => ({ ok: false, error: { codigo } });
const exito = (solicitud: SolicitudDeOperacion): ResultadoDeOperacion => ({ ok: true, solicitud });

const montoValido = (monto: number): boolean => Number.isFinite(monto) && monto > 0;
const esTarjeta = (cuenta: Account | undefined): boolean => cuenta?.type === 'credit';
const cuotasDe = (cuotas: number | undefined): number | undefined => (Number(cuotas) > 1 ? Number(cuotas) : undefined);
const tasaValida = (tasa: number | undefined): boolean => {
  const valor = Number(tasa ?? 0);
  return Number.isFinite(valor) && valor >= 0 && valor <= 100;
};

const participaciones = (reparto: RepartoCompleto) =>
  reparto.partes?.length
    ? reparto.partes.map((p) => ({
        counterparty: p.personaId,
        basis: SHARE_BASIS.percentage,
        percent: { rate: String(Math.round(p.porcentaje * 100) / 10000) },
      }))
    : [{ counterparty: reparto.terceroId, basis: SHARE_BASIS.full }];

export function repartoCompleto(movimientoId: string, reparto: RepartoCompleto) {
  return {
    purchaseMovement: movimientoId,
    shares: participaciones(reparto),
    description: reparto.descripcion,
  };
}

export function operacionCompartida(cuerpo: CreateMovementBody, reparto: RepartoCompleto) {
  return { purchase: cuerpo, shares: participaciones(reparto), description: reparto.descripcion };
}

type CuerpoSinClave = Omit<CreateMovementBody, 'idempotencyKey'>;

function cuerpoDeCompra(
  intencion: IntencionDeGasto | IntencionDeIngreso | IntencionDeCompraParaTercero,
  cuenta: Account,
  env: EntornoDeOperacion,
): CreateMovementBody {
  return { ...cuerpoSinClave(intencion, cuenta, env), idempotencyKey: env.nuevaClave() };
}

function cuerpoSinClave(
  intencion: IntencionDeGasto | IntencionDeIngreso | IntencionDeCompraParaTercero,
  cuenta: Account,
  env: EntornoDeOperacion,
): CuerpoSinClave {
  const esIngreso = intencion.tipo === 'ingreso';
  const conTarjeta = esTarjeta(cuenta);
  const categoria = env.categoria(intencion.categoria);
  const contraparte =
    intencion.tipo === 'compraParaTercero'
      ? intencion.terceroId
      : intencion.tipo === 'ingreso'
        ? intencion.contraparteId
        : undefined;
  const aUnaCuota = intencion.balde === CARD_BUCKET.singleInstallmentPurchases;
  const cuotas = aUnaCuota ? 1 : cuotasDe(intencion.cuotas);
  const sinInteres =
    intencion.balde === CARD_BUCKET.zeroRatePurchases ||
    (intencion.balde === CARD_BUCKET.deferredInstallmentPurchases && cuotas === undefined);
  // La tasa queda en la compra y no se recalcula cuando cambien los términos de la tarjeta.
  const aprPropia = sinInteres
    ? 0
    : aUnaCuota
      ? cuenta.chargesInterestOnSingleInstallment
        ? cuenta.annualRate
        : undefined
      : cuotas === undefined || intencion.tasaDeCuota === undefined
        ? undefined
        : anualDesdeMensual(intencion.tasaDeCuota);
  const dolares = intencion.enDolares;
  return {
    date: intencion.fecha,
    kind: esIngreso ? MovementKind.income : conTarjeta ? MovementKind.cardPurchase : MovementKind.expense,
    effect: esIngreso ? EconomicEffect.income : EconomicEffect.expense,
    flow: esIngreso ? CashFlow.inflow : CashFlow.outflow,
    amount: dolares
      ? { amount: String(dolares.monto), currency: 'USD' }
      : { amount: String(intencion.monto), currency: cuenta.currency },
    links: {
      ...(conTarjeta ? { card: cuenta.id } : { account: cuenta.id }),
      ...(categoria ? { category: categoria.id } : {}),
      ...(contraparte ? { counterparty: contraparte } : {}),
    },
    rate: dolares ? textoDeTasa(dolares.tasa, dolares.tasaExacta) : undefined,
    rateAsOf: dolares ? intencion.fecha : undefined,
    description: intencion.descripcion,
    purchaseApr: conTarjeta ? aprPropia : undefined,
    installments: conTarjeta ? cuotas : undefined,
    cardBucket: conTarjeta && intencion.balde ? intencion.balde : undefined,
    time: intencion.hora ? `${intencion.hora}:00` : undefined,
  };
}

function validarCompra(
  intencion: IntencionDeGasto | IntencionDeIngreso | IntencionDeCompraParaTercero,
  env: EntornoDeOperacion,
  permisoBase: string,
): { readonly cuenta: Account } | ErrorDeOperacion {
  if (!env.permite(permisoBase)) return { codigo: 'sin_permiso' };
  if (intencion.enDolares && !montoValido(intencion.enDolares.monto)) return { codigo: 'monto_en_dolares_invalido' };
  if (intencion.enDolares && !(intencion.enDolares.tasa > 0)) return { codigo: 'tasa_de_cambio_invalida' };
  if (!montoValido(intencion.monto)) return { codigo: 'monto_invalido' };
  const cuenta = env.cuenta(intencion.cuentaId);
  if (!cuenta) return { codigo: 'cuenta_invalida' };
  if (intencion.tipo === 'ingreso') {
    if (esTarjeta(cuenta)) return { codigo: 'ingreso_en_tarjeta' };
    if (intencion.exigeContraparte && !(intencion.contraparteId && env.persona(intencion.contraparteId)))
      return { codigo: 'contraparte_requerida' };
  } else if (esTarjeta(cuenta) && !env.permite(P.movimientos.creditos.crear))
    return { codigo: 'compra_con_tarjeta_prohibida' };
  return { cuenta };
}

const esError = (valor: object): valor is ErrorDeOperacion => 'codigo' in valor;

function recurrenciaDelGasto(
  intencion: IntencionDeGasto | IntencionDeIngreso,
  cuerpo: CreateMovementBody,
  env: EntornoDeOperacion,
): CreateRecurrenceBody | ErrorDeOperacion {
  if (!env.permite(P.calendario.recurrencias.crear)) return { codigo: 'sin_permiso' };
  const frequency = FRECUENCIA_DE_RECURRENCIA[intencion.frecuencia ?? ''];
  if (!frequency || cuerpo.amount.currency !== env.monedaBase) return { codigo: 'recurrencia_no_disponible' };
  return {
    name: intencion.descripcion,
    movementTemplate: cuerpo.kind,
    amount: cuerpo.amount,
    target: { ...cuerpo.links },
    schedule: {
      frequency,
      interval: 1,
      start: intencion.fecha,
      end: null,
      dayOfMonth: frequency === FRECUENCIA_DE_RECURRENCIA['monthly'] ? Number(intencion.fecha.slice(-2)) : null,
      dayOfWeek: null,
    },
  };
}

function operarCompra(
  intencion: IntencionDeGasto | IntencionDeIngreso,
  env: EntornoDeOperacion,
  permisoBase: string,
): ResultadoDeOperacion {
  const validada = validarCompra(intencion, env, permisoBase);
  if (esError(validada)) return fallo(validada.codigo);
  const cuerpo = cuerpoDeCompra(intencion, validada.cuenta, env);
  const recurrencia = intencion.recurrente ? recurrenciaDelGasto(intencion, cuerpo, env) : undefined;
  if (recurrencia && esError(recurrencia)) return fallo(recurrencia.codigo);
  return exito({
    via: 'movimiento',
    cuerpo,
    ...(recurrencia ? { recurrencia } : {}),
    presentacion: {
      descripcion: intencion.descripcion,
      categoria: intencion.categoria,
      recurrente: intencion.recurrente,
    },
  });
}

function enlaceCategoria(nombre: string | undefined, env: EntornoDeOperacion) {
  if (!nombre) return {};
  const category = env.categoria(nombre)?.id;
  return category ? { category } : {};
}

function solicitudDePrestamo(
  datos: {
    fecha: string;
    descripcion: string;
    monto: number;
    categoria?: string;
    sentido: IntencionDePrestamo['sentido'];
    contraparte: Person;
    cuenta: Account;
    producto?: IntencionDePrestamo['producto'];
    tasaMensual?: number;
    tasaMoraMensual?: number;
    plazoMeses?: number;
    modoDeTarjeta?: IntencionDePrestamo['modoDeTarjeta'];
    moneda?: string;
    tasa?: number;
    tasaExacta?: string;
  },
  env: EntornoDeOperacion,
): SolicitudDeOperacion {
  const recibido = datos.sentido === 'recibido';
  const plazo = Number(datos.plazoMeses) > 0 ? Math.round(Number(datos.plazoMeses)) : undefined;
  const tasa = datos.tasaMensual === undefined || datos.tasaMensual === null ? undefined : Number(datos.tasaMensual);
  const moneda = datos.moneda ?? datos.cuenta.currency;
  return {
    via: 'prestamo',
    cuerpo: {
      date: datos.fecha,
      ...enlaceCategoria(datos.categoria, env),
      direction: recibido ? OBLIGATION_DIRECTION.payable : OBLIGATION_DIRECTION.receivable,
      counterparty: datos.contraparte.id,
      amount: { amount: String(datos.monto), currency: moneda },
      ...(moneda !== env.monedaBase ? { rate: textoDeTasa(datos.tasa!, datos.tasaExacta), rateAsOf: datos.fecha } : {}),
      ...(esTarjeta(datos.cuenta)
        ? { card: datos.cuenta.id, cardMode: LOAN_CARD_MODE[datos.modoDeTarjeta ?? 'purchase'] }
        : { account: datos.cuenta.id }),
      product: datos.producto ? LOAN_PRODUCT[datos.producto] : LOAN_PRODUCT.informal,
      monthlyRate: tasa === undefined ? undefined : tasa / 100,
      ...(datos.tasaMoraMensual == null ? {} : { lateMonthlyRate: datos.tasaMoraMensual / 100 }),
      termMonths: plazo,
      description: datos.descripcion || undefined,
      idempotencyKey: env.nuevaClave(),
    },
    presentacion: {
      descripcion: datos.descripcion || datos.contraparte.name,
      categoria: datos.categoria ?? '',
      persona: datos.contraparte.name,
      propiedad: 'loaned',
      producto: datos.producto,
      plazoMeses: plazo,
      aprAnual: tasa === undefined ? undefined : anualDesdeMensual(tasa),
    },
  };
}

function operarPrestamo(intencion: IntencionDePrestamo, env: EntornoDeOperacion): ResultadoDeOperacion {
  const permiso = intencion.producto ? P.movimientos.creditos.crear : P.movimientos.prestamos.crear;
  if (!env.permite(permiso)) return fallo('sin_permiso');
  if (!montoValido(intencion.monto)) return fallo('monto_invalido');
  const cuenta = env.cuenta(intencion.cuentaId);
  if (!cuenta) return fallo('cuenta_invalida');
  if (intencion.sentido === 'recibido' && esTarjeta(cuenta)) return fallo('ingreso_en_tarjeta');
  const moneda = intencion.moneda ?? cuenta.currency;
  if (
    moneda !== cuenta.currency &&
    (esTarjeta(cuenta) ? !(cuenta.dualCurrency && ['COP', 'USD'].includes(moneda)) : cuenta.currency !== env.monedaBase)
  )
    return fallo('operacion_moneda_incompatible');
  if (moneda !== env.monedaBase && (!Number.isFinite(intencion.tasa) || !(intencion.tasa! > 0)))
    return fallo('tasa_de_cambio_invalida');
  const contraparte = env.persona(intencion.contraparteId);
  if (!contraparte) return fallo('contraparte_requerida');
  if (!tasaValida(intencion.tasaMensual) || !tasaValida(intencion.tasaMoraMensual)) return fallo('tasa_invalida');
  if (intencion.producto && intencion.sentido === 'recibido') {
    if (intencion.tasaMensual === undefined || intencion.tasaMensual === null) return fallo('tasa_requerida');
    if (!Number.isInteger(intencion.plazoMeses) || intencion.plazoMeses! < 1 || intencion.plazoMeses! > 480)
      return fallo('plazo_requerido');
  }
  return exito(solicitudDePrestamo({ ...intencion, contraparte, cuenta }, env));
}

function operarCompraParaTercero(
  intencion: IntencionDeCompraParaTercero,
  env: EntornoDeOperacion,
): ResultadoDeOperacion {
  const validada = validarCompra(intencion, env, P.movimientos.crear);
  if (esError(validada)) return fallo(validada.codigo);
  if (intencion.recurrente) return fallo('recurrencia_no_disponible');
  const partes = intencion.partes;
  if (partes) {
    if (!esTarjeta(validada.cuenta)) return fallo('cuenta_invalida');
    if (
      !partes.length ||
      partes.some((p) => !env.persona(p.personaId) || env.persona(p.personaId)?.kind === 'institution') ||
      new Set(partes.map((p) => p.personaId)).size !== partes.length
    )
      return fallo('contraparte_requerida');
    if (
      partes.some(
        (p) =>
          !Number.isFinite(p.porcentaje) || p.porcentaje <= 0 || Math.round(p.porcentaje * 100) / 100 !== p.porcentaje,
      ) ||
      partes.reduce((s, p) => s + Math.round(p.porcentaje * 100), 0) > 10000
    )
      return fallo('monto_invalido');
  }
  const tercero = env.persona(intencion.terceroId);
  if (!tercero) return fallo('contraparte_requerida');
  if (!esTarjeta(validada.cuenta) && !intencion.enDolares && validada.cuenta.currency !== env.monedaBase)
    return fallo('tasa_de_cambio_invalida');
  if (!esTarjeta(validada.cuenta))
    return exito(
      solicitudDePrestamo(
        {
          fecha: intencion.fecha,
          categoria: intencion.categoria,
          descripcion: intencion.descripcion,
          monto: intencion.enDolares?.monto ?? intencion.monto,
          moneda: intencion.enDolares ? 'USD' : validada.cuenta.currency,
          tasa: intencion.enDolares?.tasa,
          tasaExacta: intencion.enDolares?.tasaExacta,
          sentido: 'otorgado',
          contraparte: tercero,
          cuenta: validada.cuenta,
        },
        env,
      ),
    );
  const reparto = { ...(partes ? { partes } : {}), terceroId: tercero.id, descripcion: intencion.descripcion || null };
  const sinClave = cuerpoSinClave(intencion, validada.cuenta, env);
  return exito({
    via: 'compraCompartida',
    cuerpo: { ...sinClave, idempotencyKey: env.claveDeOperacion(JSON.stringify({ sinClave, reparto })) },
    reparto,
    presentacion: {
      descripcion: intencion.descripcion,
      categoria: intencion.categoria,
      recurrente: intencion.recurrente,
      persona: partes ? partes.map((p) => env.persona(p.personaId)?.name).join(', ') : tercero.name,
      propiedad: 'loaned',
    },
  });
}

function operarCorreccion(
  intencion: Extract<IntencionDeMovimiento, { tipo: 'correccion' }>,
  env: EntornoDeOperacion,
): ResultadoDeOperacion {
  if (!env.permite(P.movimientos.editar)) return fallo('sin_permiso');
  const original = env.movimiento(intencion.originalId);
  if (!original) return fallo('movimiento_no_encontrado');
  if (original.movementSubtype || original.kind === 'payment' || original.loanRole) return fallo('no_corregible');
  if (intencion.reemplazo.balde === CARD_BUCKET.balanceTransfer && original.cardBucket !== CARD_BUCKET.balanceTransfer)
    return fallo('cartera_no_disponible');
  const validada = validarCompra(intencion.reemplazo, env, P.movimientos.editar);
  if (esError(validada)) return fallo(validada.codigo);
  return exito({
    via: 'correccion',
    originalId: original.id,
    cuerpo: cuerpoDeCompra(intencion.reemplazo, validada.cuenta, env),
    presentacion: {
      descripcion: intencion.reemplazo.descripcion,
      categoria: intencion.reemplazo.categoria,
      recurrente: intencion.reemplazo.recurrente,
    },
  });
}

function conversionDestino(
  intencion: ConversionDeDestino & { monto: number; tasa?: number; tasaExacta?: string },
  monedaOrigen: string,
  monedaDestino: string,
  env: EntornoDeOperacion,
): Pick<CreateTransferBody, 'destinationAmount' | 'destinationRate'> | ErrorDeOperacion {
  if (monedaOrigen === monedaDestino) return {};
  if (intencion.monedaDestino !== monedaDestino) return { codigo: 'operacion_moneda_incompatible' };
  if (!montoValido(intencion.montoDestino ?? 0)) return { codigo: 'operacion_destino_monto' };
  if (monedaDestino !== env.monedaBase && (!Number.isFinite(intencion.tasaDestino) || !(intencion.tasaDestino! > 0)))
    return { codigo: 'operacion_destino_tasa' };
  // El API repite esta comprobación en decimal: no hay ajuste de moneda ni comisión implícita.
  if (monedaOrigen !== env.monedaBase && (!Number.isFinite(intencion.tasa) || !(intencion.tasa! > 0)))
    return { codigo: 'tasa_de_cambio_invalida' };
  const origenBase = importeEnBaseMenor(
    intencion.monto,
    monedaOrigen,
    env.monedaBase,
    intencion.tasa,
    intencion.tasaExacta,
  );
  const destinoBase = importeEnBaseMenor(
    intencion.montoDestino!,
    monedaDestino,
    env.monedaBase,
    intencion.tasaDestino,
    intencion.tasaDestinoExacta,
  );
  if (origenBase === null || destinoBase === null || origenBase <= 0n || origenBase !== destinoBase)
    return { codigo: 'operacion_conversion_no_cuadra' };
  return {
    destinationAmount: { amount: String(intencion.montoDestino), currency: monedaDestino },
    ...(monedaDestino !== env.monedaBase
      ? { destinationRate: textoDeTasa(intencion.tasaDestino!, intencion.tasaDestinoExacta) }
      : {}),
  };
}

function operarTransferencia(
  intencion: Extract<IntencionDeMovimiento, { tipo: 'transferencia' }>,
  env: EntornoDeOperacion,
): ResultadoDeOperacion {
  if (!env.permite(P.movimientos.transferencias.crear)) return fallo('sin_permiso');
  const origen = env.cuenta(intencion.origenId);
  if (!origen) return fallo('cuenta_invalida');
  const destino = env.cuenta(intencion.destinoId);
  if (!destino || destino.id === origen.id) return fallo('destino_invalido');
  if (esTarjeta(origen) || esTarjeta(destino)) return fallo('transferencia_con_tarjeta');
  const conversion = conversionDestino(intencion, origen.currency, destino.currency, env);
  if ('codigo' in conversion) return fallo(conversion.codigo);
  const requiereTasa = origen.currency !== env.monedaBase;
  if (!montoValido(intencion.monto)) return fallo(requiereTasa ? 'monto_en_dolares_invalido' : 'monto_invalido');
  if (requiereTasa && (!Number.isFinite(intencion.tasa) || !(intencion.tasa! > 0)))
    return fallo('tasa_de_cambio_invalida');
  return exito({
    via: 'transferencia',
    cuerpo: {
      ...enlaceCategoria(intencion.categoria, env),
      date: intencion.fecha,
      amount: { amount: String(intencion.monto), currency: origen.currency },
      sourceAccount: origen.id,
      destinationAccount: destino.id,
      ...conversion,
      description: intencion.descripcion,
      idempotencyKey: env.nuevaClave(),
      ...(requiereTasa ? { rate: textoDeTasa(intencion.tasa!, intencion.tasaExacta) } : {}),
      ...(requiereTasa || conversion.destinationRate ? { rateAsOf: intencion.fecha } : {}),
    },
  });
}

function operarAvance(
  intencion: Extract<IntencionDeMovimiento, { tipo: 'avance' }>,
  env: EntornoDeOperacion,
): ResultadoDeOperacion {
  if (!env.permite(P.movimientos.avances.crear)) return fallo('sin_permiso');
  const tarjeta = env.cuenta(intencion.tarjetaId);
  if (!tarjeta) return fallo('cuenta_invalida');
  const destino = env.cuenta(intencion.destinoId);
  if (!esTarjeta(tarjeta) || esTarjeta(destino)) return fallo('avance_con_cuentas_invalidas');
  if (!destino || destino.id === tarjeta.id) return fallo('destino_invalido');
  const moneda = intencion.moneda ?? tarjeta.currency;
  const aceptaMoneda =
    moneda === tarjeta.currency || (tarjeta.dualCurrency === true && ['COP', 'USD'].includes(moneda));
  if (!aceptaMoneda) return fallo('operacion_moneda_incompatible');
  const conversion = conversionDestino(intencion, moneda, destino.currency, env);
  if ('codigo' in conversion) return fallo(conversion.codigo);
  const requiereTasa = moneda !== env.monedaBase;
  if (!montoValido(intencion.monto)) return fallo(requiereTasa ? 'monto_en_dolares_invalido' : 'monto_invalido');
  if (requiereTasa && (!Number.isFinite(intencion.tasa) || !(intencion.tasa! > 0)))
    return fallo('tasa_de_cambio_invalida');
  if (!tasaValida(intencion.tasaDeCuota)) return fallo('tasa_invalida');
  const cuotas = cuotasDe(intencion.cuotas);
  return exito({
    via: 'avance',
    cuerpo: {
      ...enlaceCategoria(intencion.categoria, env),
      date: intencion.fecha,
      amount: { amount: String(intencion.monto), currency: moneda },
      card: tarjeta.id,
      account: destino.id,
      ...conversion,
      description: intencion.descripcion,
      idempotencyKey: env.nuevaClave(),
      ...(requiereTasa ? { rate: textoDeTasa(intencion.tasa!, intencion.tasaExacta) } : {}),
      ...(requiereTasa || conversion.destinationRate ? { rateAsOf: intencion.fecha } : {}),
      installments: cuotas,
      apr: intencion.tasaDeCuota == null ? undefined : anualDesdeMensual(intencion.tasaDeCuota),
    },
  });
}

function operarPagoDeTarjeta(
  intencion: Extract<IntencionDeMovimiento, { tipo: 'pagoDeTarjeta' }>,
  env: EntornoDeOperacion,
): ResultadoDeOperacion {
  if (!env.permite(P.movimientos.pagos.crear)) return fallo('sin_permiso');
  if (!montoValido(intencion.monto)) return fallo('monto_invalido');
  const origen = env.cuenta(intencion.origenId);
  if (!origen) return fallo('cuenta_invalida');
  const tarjeta = env.cuenta(intencion.tarjetaId);
  if (!tarjeta || tarjeta.id === origen.id || tarjeta.type !== 'credit' || origen.type === 'credit')
    return fallo('destino_invalido');
  const destino = intencion.monedaDestino ?? tarjeta.currency;
  if (destino !== tarjeta.currency && !(tarjeta.dualCurrency && ['COP', 'USD'].includes(destino)))
    return fallo('pago_moneda_incompatible');
  if (origen.currency !== destino && !intencion.monedaDestino) return fallo('pago_moneda_incompatible');
  const conversion = conversionDestino(intencion, origen.currency, destino, env);
  if ('codigo' in conversion) return fallo(conversion.codigo);
  const requiereTasa = origen.currency !== env.monedaBase;
  if (requiereTasa && (!Number.isFinite(intencion.tasa) || !(intencion.tasa! > 0)))
    return fallo('tasa_de_cambio_invalida');
  return exito({
    via: 'pagoDeTarjeta',
    cuerpo: {
      ...enlaceCategoria(intencion.categoria, env),
      date: intencion.fecha,
      amount: { amount: String(intencion.monto), currency: origen.currency },
      account: origen.id,
      card: tarjeta.id,
      description: intencion.descripcion,
      idempotencyKey: env.nuevaClave(),
      ...(requiereTasa ? { rate: textoDeTasa(intencion.tasa!, intencion.tasaExacta) } : {}),
      ...(requiereTasa || conversion.destinationRate ? { rateAsOf: intencion.fecha } : {}),
      ...conversion,
      ...desgloseDelPago(intencion.desglose, destino),
    },
  });
}

function desgloseDelPago(
  desglose: readonly { readonly concepto: number; readonly monto: number }[] | undefined,
  moneda: string,
): Pick<CreateCardPaymentBody, 'allocation'> {
  const partes = (desglose ?? []).filter((parte) => parte.monto > 0);
  return partes.length
    ? {
        allocation: partes.map((parte) => ({
          bucket: parte.concepto,
          amount: { amount: String(parte.monto), currency: moneda },
        })),
      }
    : {};
}

function operarTarjetaPrestada(
  intencion: Extract<IntencionDeMovimiento, { tipo: 'tarjetaPrestada' }>,
  env: EntornoDeOperacion,
): ResultadoDeOperacion {
  if (!env.permite(P.movimientos.prestamos.crear)) return fallo('sin_permiso');
  if (!montoValido(intencion.monto)) return fallo('monto_invalido');
  const moneda = intencion.moneda ?? env.monedaBase;
  if (moneda !== env.monedaBase && (!Number.isFinite(intencion.tasa) || !(intencion.tasa! > 0)))
    return fallo('tasa_de_cambio_invalida');
  const prestamista = env.persona(intencion.prestamistaId);
  if (!prestamista) return fallo('contraparte_requerida');
  return exito({
    via: 'tarjetaPrestada',
    cuerpo: {
      ...enlaceCategoria(intencion.categoria, env),
      date: intencion.fecha,
      direction: OBLIGATION_DIRECTION.payable,
      counterparty: prestamista.id,
      amount: { amount: String(intencion.monto), currency: moneda },
      ...(moneda !== env.monedaBase
        ? { rate: textoDeTasa(intencion.tasa!, intencion.tasaExacta), rateAsOf: intencion.fecha }
        : {}),
      product: LOAN_PRODUCT.informal,
      description: intencion.descripcion || undefined,
      idempotencyKey: env.nuevaClave(),
      borrowedCard: true,
      borrowedCardName: intencion.nombreDeTarjeta?.trim() || undefined,
      termMonths: Number(intencion.plazoMeses) > 0 ? Math.round(Number(intencion.plazoMeses)) : undefined,
      monthlyRate:
        intencion.tasaMensual === undefined || intencion.tasaMensual === null
          ? undefined
          : Number(intencion.tasaMensual) / 100,
    },
  });
}

function operarReclasificacion(
  intencion: Extract<IntencionDeMovimiento, { tipo: 'reclasificacion' }>,
  env: EntornoDeOperacion,
): ResultadoDeOperacion {
  if (!env.permite(P.movimientos.editar)) return fallo('sin_permiso');
  return exito({
    via: 'reclasificacion',
    movimientoId: intencion.movimientoId,
    cuerpo: {
      category: env.categoria(intencion.categoria)?.id ?? null,
      description: intencion.descripcion || null,
    },
    presentacion: { descripcion: intencion.descripcion, categoria: intencion.categoria },
  });
}

const fechaDe = (intencion: IntencionDeMovimiento): string | undefined => {
  switch (intencion.tipo) {
    case 'reclasificacion':
      return undefined;
    case 'correccion':
      return intencion.reemplazo.fecha;
    default:
      return intencion.fecha;
  }
};

const esFechaFutura = (intencion: IntencionDeMovimiento, hoy: string): boolean => {
  const fecha = fechaDe(intencion);
  return fecha !== undefined && fecha > hoy;
};

export function operar(intencion: IntencionDeMovimiento, env: EntornoDeOperacion): ResultadoDeOperacion {
  if (esFechaFutura(intencion, env.hoy)) return fallo('fecha_futura');
  switch (intencion.tipo) {
    case 'gasto':
    case 'ingreso':
      if (intencion.balde === CARD_BUCKET.balanceTransfer) return fallo('cartera_no_disponible');
      return operarCompra(intencion, env, P.movimientos.crear);
    case 'compraParaTercero':
      if (intencion.balde === CARD_BUCKET.balanceTransfer) return fallo('cartera_no_disponible');
      return operarCompraParaTercero(intencion, env);
    case 'transferencia':
      return operarTransferencia(intencion, env);
    case 'avance':
      return operarAvance(intencion, env);
    case 'pagoDeTarjeta':
      return operarPagoDeTarjeta(intencion, env);
    case 'prestamo':
      return operarPrestamo(intencion, env);
    case 'tarjetaPrestada':
      return operarTarjetaPrestada(intencion, env);
    case 'correccion':
      return operarCorreccion(intencion, env);
    case 'reclasificacion':
      return operarReclasificacion(intencion, env);
  }
}
