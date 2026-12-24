import type { Account, Movement, ViewData } from '@core/state';
import { baseCurrency, isForeignCurrency, returnRate } from '@core/utils';
import type { DeudaConPersona } from '@features/people';
import { describirNumeroDeCuota } from '@core/compromisos';
import { cuotasCubiertasPorMovimiento } from '@features/people/dominio/deudas';
import { anualDesdeMensual } from '@core/utils/tasas';
import { SIN_DATO, hechosConDato } from '@shared/utils';
import { trayectoDeInversion } from '@core/modelo/trayecto-de-inversion';
import { estadoDeMovimiento } from '@shared/movements/movimiento-presentacion';

export { hechosConDato };

type Translate = (key: string, params?: Record<string, string | number>) => string;
type Person = ViewData['people'][number];
type Investment = ViewData['investments'][number];

export interface InspectorFactsContext {
  t: Translate;
  money: (value: number, currency?: string) => string;
  number: (value: number, maximumFractionDigits?: number) => string;
  accountName: (id: string) => string | undefined;
  nombreDeInversion?: (id: string) => string | undefined;
  entidadDeInversion?: (id: string) => string | undefined;
  accountType?: (id: string) => Account['type'] | undefined;
  fechaLarga?: (iso: string) => string;
}

export type InspectorFact = readonly [string, string];

function cuotasDe(m: Movement, t: Translate, accountType: InspectorFactsContext['accountType']): string {
  if (m.loanRole === 'repayment') return SIN_DATO;
  if (m.installmentTotal)
    return t('workspace.inspector.facts.installmentsOf', {
      current: m.installmentCurrent ?? 1,
      total: m.installmentTotal,
    });
  return m.amount < 0 && accountType?.(m.accountId) === 'credit'
    ? t('movements.column.financing.singleInstallment')
    : t('movements.column.financing.none');
}

function recurrenciaDe(m: Movement, t: Translate): string {
  if (!m.recurring) return t('movements.column.financing.none');
  return `✓ ${t(`movements.column.recurrence.${m.recurrence ?? 'unknown'}`)}`;
}

export function hechosDeMovimiento(
  m: Movement,
  { t, accountName, accountType, number, fechaLarga, nombreDeInversion, entidadDeInversion }: InspectorFactsContext,
): InspectorFact[] {
  const cuenta = accountName(m.accountId) ?? m.accountName;
  const contraparte =
    m.person ?? m.entidadDeInversion?.nombre ?? (m.inversionId ? entidadDeInversion?.(m.inversionId) : undefined);
  const trayecto = trayectoDeInversion(m, cuenta, nombreDeInversion?.(m.movimientoDeInversion?.id ?? ''));
  return [
    [t('workspace.inspector.facts.date'), fechaLarga ? fechaLarga(m.date.slice(0, 10)) : m.date],
    ...(trayecto
      ? ([
          [t('workspace.inspector.facts.origin'), trayecto.origen ?? SIN_DATO],
          [t('workspace.inspector.facts.destination'), trayecto.destino ?? SIN_DATO],
        ] as const)
      : ([[t('workspace.inspector.facts.account'), cuenta ?? SIN_DATO]] as const)),
    [
      t('workspace.inspector.facts.product'),
      t(`movements.column.product.${accountType?.(m.accountId) === 'credit' ? 'credit' : 'debit'}`),
    ],
    ...(contraparte ? ([[t('movements.column.counterparty'), contraparte]] as const) : []),
    [t('workspace.inspector.facts.category'), m.category || t('movements.column.financing.none')],
    [
      t('workspace.inspector.facts.nature'),
      m.sinFlujo
        ? t('movements.column.effect.neutral')
        : m.amount < 0
          ? t('movements.column.effect.debit')
          : t('movements.column.effect.credit'),
    ],
    [
      t('workspace.inspector.facts.status'),
      t(
        m.status === 'pending' ? 'movements.column.effect.pending' : `movements.column.status.${estadoDeMovimiento(m)}`,
      ),
    ],
    [
      t('workspace.inspector.facts.responsibility'),
      m.person ? t('workspace.inspector.facts.loanedTo', { person: m.person }) : t('workspace.inspector.facts.own'),
    ],
    [t('workspace.inspector.facts.installments'), cuotasDe(m, t, accountType)],
    [t('workspace.inspector.facts.recurrence'), recurrenciaDe(m, t)],
    [t('workspace.inspector.facts.loan'), t(claveDePrestamo(m.loanRole))],
    [
      t('workspace.inspector.facts.originalCurrency'),
      isForeignCurrency(m.originalCurrency)
        ? t('workspace.inspector.facts.originalCurrencyValue', {
            currency: m.originalCurrency ?? '',
            amount: number(m.originalAmount ?? 0, 2),
            rate: number(m.exchangeRate ?? 0, 2),
          })
        : (m.originalCurrency ?? baseCurrency()),
    ],
  ];
}

export function hechosDeCuenta(a: Account, { t, money, number }: InspectorFactsContext): InspectorFact[] {
  const hechos: InspectorFact[] = [
    [t('workspace.inspector.facts.lastFour'), a.lastFour ? '•••• ' + a.lastFour : SIN_DATO],
    [t('workspace.inspector.facts.currency'), a.currency],
  ];
  if (a.currency === 'USD')
    hechos.push([
      t('workspace.inspector.facts.referenceRate'),
      a.exchangeRate === undefined ? t('workspace.inspector.facts.undefined') : number(a.exchangeRate, 2),
    ]);
  if (a.type !== 'credit') return hechos;
  return [
    ...hechos,
    [t('workspace.inspector.facts.cutoff'), a.cutDay ? String(a.cutDay) : SIN_DATO],
    [t('workspace.inspector.facts.dueDate'), a.dueDay ? String(a.dueDay) : SIN_DATO],
    [t('workspace.inspector.facts.limit'), a.limit ? money(a.limit) : SIN_DATO],
  ];
}

export function hechosDePersona(p: Person, { t, money }: InspectorFactsContext): InspectorFact[] {
  return [
    [t('workspace.inspector.facts.owed'), money(p.owed)],
    [t('workspace.inspector.facts.owing'), money(p.owing)],
    [t('workspace.inspector.facts.balance'), money(p.owed - p.owing)],
  ];
}

export function hechosDeInversion(i: Investment, { t, money, number }: InspectorFactsContext): InspectorFact[] {
  const sinCosto = i.cost === 0 && i.value > 0;
  const ganancia = i.sinValoracion ? 0 : i.value - i.cost;
  const tasa = returnRate(i.value, i.cost);
  return [
    [t('workspace.inspector.facts.instrument'), i.type],
    [t('workspace.inspector.facts.risk'), i.risk ?? SIN_DATO],
    [t('workspace.inspector.facts.institution'), i.institution ?? SIN_DATO],
    [t('workspace.inspector.facts.units'), String(i.units ?? 0)],
    [t('workspace.inspector.facts.netContributions'), money(i.netContributions, i.currency)],
    [t('workspace.inspector.facts.cost'), money(i.cost, i.currency)],
    [t('workspace.inspector.facts.value'), money(i.value, i.currency)],
    [t('workspace.inspector.facts.gain'), sinCosto ? t('portfolio.value.noCost') : money(ganancia, i.currency)],
    [t('workspace.inspector.facts.variation'), tasa === null ? SIN_DATO : `${number(tasa, 1)} %`],
    [t('workspace.inspector.facts.lastValuation'), i.valuedAt ?? t('workspace.inspector.facts.noValuation')],
  ];
}

function claveDePrestamo(rol: Movement['loanRole']): string {
  if (rol === 'lent') return 'workspace.inspector.facts.loanGiven';
  if (rol === 'borrowed') return 'workspace.inspector.facts.loanReceived';
  if (rol === 'repayment') return 'workspace.inspector.facts.loanRepayment';
  if (rol === 'charge') return 'workspace.inspector.facts.loanCharge';
  return 'workspace.inspector.facts.notApplicable';
}

function numeroDeCuota(cuota: ReturnType<typeof cuotasCubiertasPorMovimiento>[number], t: Translate): string {
  return cuota.numero !== null && cuota.total !== null ? describirNumeroDeCuota(cuota.numero, cuota.total, t) : '';
}

export function describirMovimiento(movimiento: Movement, deuda: DeudaConPersona | undefined, t: Translate): string {
  if (!deuda || movimiento.loanRole !== 'repayment') return movimiento.description;
  const cuotas = cuotasCubiertasPorMovimiento(deuda, movimiento.id)
    .map((cuota) => numeroDeCuota(cuota, t))
    .filter(Boolean);
  const faltantes = cuotas.filter((cuota) => !movimiento.description.includes(cuota));
  return [movimiento.description, ...faltantes].filter(Boolean).join(' · ');
}

export function hechosDeCredito(
  deuda: DeudaConPersona,
  { t, money, number, fechaLarga }: Pick<InspectorFactsContext, 't' | 'money' | 'number' | 'fechaLarga'>,
  movimiento?: Movement,
): InspectorFact[] {
  const hechos: InspectorFact[] = [[t('workspace.inspector.facts.creditCounterparty'), deuda.persona]];
  if (deuda.totalCuotas)
    hechos.push([
      t('workspace.inspector.facts.creditTerm'),
      t('workspace.inspector.facts.creditTermValue', { months: deuda.totalCuotas }),
    ]);
  if (movimiento?.loanRole === 'repayment') {
    const cuotas = cuotasCubiertasPorMovimiento(deuda, movimiento.id);
    const numeros = cuotas.map((cuota) => numeroDeCuota(cuota, t)).filter(Boolean);
    if (numeros.length) hechos.push([t('people.debts.column.installmentNumber'), numeros.join(' · ')]);
    if (cuotas.length) {
      const detalle = cuotas.map((cuota) => {
        const resumen = t('workspace.inspector.facts.creditPaymentDetail', {
          due: fechaLarga ? fechaLarga(cuota.vencimiento) : cuota.vencimiento,
          status: t('workspace.inspector.facts.creditPaymentStatus.' + cuota.estado),
        });
        return cuota.diasDeAtraso > 0
          ? resumen + ' · ' + t('workspace.inspector.facts.creditDelayDays') + ': ' + number(cuota.diasDeAtraso, 0)
          : resumen;
      });
      hechos.push([t('workspace.inspector.facts.creditPaidInstallment'), detalle.join('; ')]);
    }
    const monedaDelPago = movimiento.originalCurrency ?? deuda.moneda;
    const totalPagado = Math.abs(
      movimiento.originalAmount ??
        (movimiento.originalCurrency && isForeignCurrency(movimiento.originalCurrency)
          ? Number.NaN
          : movimiento.amount),
    );
    if (Number.isFinite(totalPagado))
      hechos.push([t('workspace.inspector.facts.creditTotalPaid'), money(totalPagado, monedaDelPago)]);
    const abono = deuda.abonos?.find((item) => item.movimientoId === movimiento.id);
    if (abono?.interes !== undefined && abono.interes > 0)
      hechos.push([t('workspace.inspector.facts.creditInterestPaid'), money(abono.interes, deuda.moneda)]);
    if (abono?.moraPagada !== undefined)
      hechos.push([t('form.debtPayment.latePreview.paidMora'), money(abono.moraPagada, deuda.moneda)]);
    let adicionalIdentificado = abono?.moraPagada !== undefined;
    const base =
      cuotas.length === 1 &&
      deuda.cronograma.find(
        (item) => item.fecha === cuotas[0].vencimiento && item.pagoQueCompleto?.movimientoId === movimiento.id,
      )?.monto;
    if (typeof base === 'number' && base > 0 && cuotas[0].diasDeAtraso > 0) {
      hechos.push([t('workspace.inspector.facts.creditOnTimeAmount'), money(base, deuda.moneda)]);
      const adicional =
        monedaDelPago === deuda.moneda && Number.isFinite(totalPagado)
          ? Math.round((totalPagado - base) * 100) / 100
          : 0;
      if (adicional > 0) {
        adicionalIdentificado = true;
        hechos.push([t('workspace.inspector.facts.creditAdditionalPaid'), money(adicional, deuda.moneda)]);
      }
    }
    if (!adicionalIdentificado && cuotas.some((cuota) => cuota.diasDeAtraso > 0))
      hechos.push([t('workspace.inspector.facts.creditLateInterest'), t('calendar.loan.lateInterestNotItemized')]);
  } else if (deuda.totalCuotas && deuda.cuotaActual)
    hechos.push([
      t('workspace.inspector.facts.creditCurrent'),
      t('workspace.inspector.facts.creditCurrentValue', { current: deuda.cuotaActual, total: deuda.totalCuotas }),
    ]);
  if (deuda.tasaMensual !== null)
    hechos.push([
      t('workspace.inspector.facts.creditRate'),
      t('workspace.inspector.facts.creditRateValue', {
        monthly: number(deuda.tasaMensual, 2),
        annual: number(anualDesdeMensual(deuda.tasaMensual), 2),
      }),
    ]);
  if (deuda.cuota !== null) hechos.push([t('workspace.inspector.facts.creditPayment'), money(deuda.cuota)]);
  hechos.push([t('workspace.inspector.facts.creditOutstanding'), money(deuda.pendiente, deuda.moneda)]);
  return hechos;
}
