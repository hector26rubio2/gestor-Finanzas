import { I18nService } from '@core/i18n';
import { todayIso } from '@core/utils/dates';
import { Movement } from '@core/modelo/view-model';
import type { OpcionesDeMapeo } from '../opciones-de-mapeo';
import { ApiMovement } from '@core/api/api-client';
import { CARD_BUCKET } from '@core/api/card-buckets';
import { baseCurrency, parseAmount, parseMoney, parseRate } from '@core/utils/money';
import {
  CashFlow,
  classifyFamily,
  EconomicEffect,
  MovementKind,
  MovementKindCatalog,
  signOf,
} from '@core/utils/movement-kinds';

export function signoDeMovimiento(source: Pick<ApiMovement, 'flow' | 'effect' | 'reversalOf'>): 1 | -1 {
  const signo = signOf(source.flow, source.effect);
  return source.reversalOf ? (signo === 1 ? -1 : 1) : signo;
}

export function toMovement(
  i18n: I18nService,
  catalog: MovementKindCatalog,
  source: ApiMovement,
  opciones: OpcionesDeMapeo = {},
): Movement {
  const accountId = source.links['account'] ?? source.links['card'] ?? '';
  const amount = parseMoney(source.amount.base) * signoDeMovimiento(source);
  const family = catalog.family(source.kind, source.effect, source.flow);
  const loanRole = rolDePrestamo(source);
  const posicion = source.links['position'];
  const entidadDePosicion = posicion ? source.linkNames['positionInstitution'] : null;
  const esAporte = source.kind === MovementKind.investmentContribution;
  const esRetiro = source.kind === MovementKind.investmentWithdrawal;
  return {
    id: source.id,
    tipoApi: source.kind,
    ...(source.links['counterparty'] ? { personaId: source.links['counterparty'] } : {}),
    ...(source.links['operation'] ? { operacionId: source.links['operation'] } : {}),
    ...(source.links['sharedPurchase'] ? { compraCompartidaId: source.links['sharedPurchase'] } : {}),
    date: source.date,
    registradoEl: source.createdAt,
    ...(source.links['recurrence'] && source.recurrenceEvidence?.scheduledOn && source.recurrenceEvidence?.occurredOn
      ? {
          evidenciaDeRecurrencia: {
            fechaEsperada: source.recurrenceEvidence.scheduledOn,
            fechaOcurrida: source.recurrenceEvidence.occurredOn,
          },
        }
      : {}),
    ...(source.time ? { hora: source.time.slice(0, 5) } : {}),
    description: source.description ?? opciones.descripcion ?? i18n.t('movements.fallback.noDescription'),
    accountId,
    accountName: (source.linkNames['account'] ?? source.linkNames['card'])?.name,
    ...(posicion ? { inversionId: posicion } : {}),
    ...(entidadDePosicion?.id && entidadDePosicion.name
      ? {
          entidadDeInversion: { id: entidadDePosicion.id, nombre: entidadDePosicion.name },
        }
      : {}),
    ...(posicion && (esAporte || esRetiro)
      ? {
          movimientoDeInversion: {
            id: posicion,
            nombre: source.linkNames['position']?.name,
            sentido: esAporte !== Boolean(source.reversalOf) ? ('aporte' as const) : ('retiro' as const),
          },
        }
      : {}),
    category: source.linkNames['category']?.name ?? opciones.categoria ?? i18n.t('movements.fallback.noCategory'),
    ...(source.kind === MovementKind.cardCashAdvance
      ? { kind: amount < 0 ? ('expense' as const) : ('income' as const), movementSubtype: 'advance' as const }
      : source.kind === MovementKind.cardBalanceTransfer
        ? { kind: 'expense' as const, movementSubtype: 'balanceTransfer' as const }
        : source.kind === MovementKind.loanCharge
          ? { kind: 'expense' as const, sinFlujo: true }
          : source.kind === MovementKind.loanRepayment && source.flow === CashFlow.none && source.links['operation']
            ? { kind: 'payment' as const, sinFlujo: true }
            : classifyFamily(family, amount)),
    effect: efectoDe(source.effect),
    ...(source.reversalOf || source.reversedBy ? { anulado: true } : {}),
    ...(source.reversalOf ? { esReverso: true } : {}),
    amount,
    ...(source.othersShare ? { parteAjena: parseMoney(source.othersShare) } : {}),
    status: 'confirmed',
    person: source.linkNames['counterparty']?.name ?? opciones.persona,
    ownership: source.links['counterparty'] ? 'loaned' : (opciones.propiedad ?? 'own'),
    recurring: Boolean(source.links['recurrence']) || opciones.recurrente === true,
    originalCurrency: source.amount.original.currency?.trim().toUpperCase() || baseCurrency(),
    originalAmount: parseAmount(source.amount.original.amount, source.amount.original.currency),
    exchangeRate: parseRate(source.amount.rate),
    exchangeRateExact: source.amount.rate,
    ...(source.installments
      ? {
          installmentTotal: source.installments,
          ...(source.paidInstallments != null
            ? {
                paidInstallments: source.paidInstallments,
                installmentCurrent: Math.min(source.installments, source.paidInstallments + 1),
              }
            : { installmentCurrent: cuotaEnCurso(source.date, source.installments) }),
        }
      : opciones.plazoMeses
        ? { installmentTotal: opciones.plazoMeses, installmentCurrent: 1 }
        : {}),
    ...(source.paidCharge ? { cargoPagado: source.paidCharge } : {}),
    ...(conceptoDeCargo(source) ? { cardBucket: conceptoDeCargo(source) } : {}),
    ...(source.allocation?.length
      ? { desglose: source.allocation.map((parte) => ({ concepto: parte.bucket, monto: parseMoney(parte.amount) })) }
      : {}),
    ...(source.purchaseApr !== null && source.purchaseApr !== undefined
      ? { purchaseApr: source.purchaseApr }
      : opciones.aprAnual !== undefined
        ? { purchaseApr: opciones.aprAnual }
        : {}),
    ...(source.links['obligation'] ? { obligationId: source.links['obligation'] } : {}),
    ...(source.links['recurrence'] ? { recurrenceId: source.links['recurrence'] } : {}),
    ...(loanRole ? { loanRole } : {}),
    ...(opciones.producto ? { loanProduct: opciones.producto } : {}),
  };
}

function efectoDe(effect: number): Movement['effect'] {
  if (effect === EconomicEffect.income) return 'income';
  if (effect === EconomicEffect.expense) return 'expense';
  return 'neutral';
}

export function cuotaEnCurso(fecha: string, total: number, hoy = todayIso()): number {
  const [a1, m1] = fecha.split('-').map(Number);
  const [a2, m2] = hoy.split('-').map(Number);
  return Math.min(total, Math.max(1, (a2 - a1) * 12 + (m2 - m1) + 1));
}

function conceptoDeCargo(source: ApiMovement): number | undefined {
  if (source.cardBucket) return source.cardBucket;
  if (source.kind === MovementKind.cardFee || source.kind === MovementKind.cardInterest) return CARD_BUCKET.fees;
  return undefined;
}

function rolDePrestamo(source: ApiMovement): Movement['loanRole'] {
  if (source.kind === MovementKind.loanDisbursement) return source.flow === CashFlow.inflow ? 'borrowed' : 'lent';
  if (source.kind === MovementKind.loanRepayment) return 'repayment';
  if (source.kind === MovementKind.loanCharge) return 'charge';
  return undefined;
}
