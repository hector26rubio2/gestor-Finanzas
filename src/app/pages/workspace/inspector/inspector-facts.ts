import type { Account, Movement, ViewData } from '@core/state';
import { baseCurrency, formatReturnRate, isForeignCurrency } from '@core/utils';
import type { DeudaConPersona } from '@features/people';
import { anualDesdeMensual } from '@core/utils/tasas';
import { SIN_DATO, hechosConDato } from '@shared/utils';

export { hechosConDato };

type Translate = (key: string, params?: Record<string, string | number>) => string;
type Person = ViewData['people'][number];
type Investment = ViewData['investments'][number];

export interface InspectorFactsContext {
  t: Translate;
  money: (value: number, currency?: string) => string;
  number: (value: number, maximumFractionDigits?: number) => string;
  accountName: (id: string) => string | undefined;
  accountType?: (id: string) => Account['type'] | undefined;
  fechaLarga?: (iso: string) => string;
}

export type InspectorFact = readonly [string, string];

function cuotasDe(m: Movement, t: Translate, accountType: InspectorFactsContext['accountType']): string {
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
  const frecuencia = m.recurrence === 'weekly' ? 'weekly' : m.recurrence === 'yearly' ? 'yearly' : 'monthly';
  return `✓ ${t(`movements.column.recurrence.${frecuencia}`)}`;
}

export function hechosDeMovimiento(
  m: Movement,
  { t, accountName, accountType, number, fechaLarga }: InspectorFactsContext,
): InspectorFact[] {
  return [
    [t('workspace.inspector.facts.date'), fechaLarga ? fechaLarga(m.date.slice(0, 10)) : m.date],
    [t('workspace.inspector.facts.account'), accountName(m.accountId) ?? SIN_DATO],
    [
      t('workspace.inspector.facts.product'),
      t(`movements.column.product.${accountType?.(m.accountId) === 'credit' ? 'credit' : 'debit'}`),
    ],
    [t('workspace.inspector.facts.category'), m.category || t('movements.column.financing.none')],
    [
      t('workspace.inspector.facts.nature'),
      m.amount < 0 ? t('movements.column.effect.debit') : t('movements.column.effect.credit'),
    ],
    [
      t('workspace.inspector.facts.status'),
      t(m.status === 'pending' ? 'movements.column.effect.pending' : 'workspace.inspector.facts.confirmed'),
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

export function hechosDeInversion(i: Investment, { t, money }: InspectorFactsContext): InspectorFact[] {
  const ganancia = i.sinValoracion ? 0 : i.value - i.cost;
  return [
    [t('workspace.inspector.facts.instrument'), i.type],
    [t('workspace.inspector.facts.risk'), i.risk ?? SIN_DATO],
    [t('workspace.inspector.facts.institution'), i.institution ?? SIN_DATO],
    [t('workspace.inspector.facts.units'), String(i.units ?? 0)],
    [t('workspace.inspector.facts.netContributions'), money(i.netContributions, i.currency)],
    [t('workspace.inspector.facts.cost'), money(i.cost, i.currency)],
    [t('workspace.inspector.facts.value'), money(i.value, i.currency)],
    [t('workspace.inspector.facts.gain'), money(ganancia, i.currency)],
    [t('workspace.inspector.facts.variation'), formatReturnRate(i.value, i.cost)],
    [t('workspace.inspector.facts.lastValuation'), i.valuedAt ?? t('workspace.inspector.facts.noValuation')],
  ];
}

function claveDePrestamo(rol: Movement['loanRole']): string {
  if (rol === 'lent') return 'workspace.inspector.facts.loanGiven';
  if (rol === 'borrowed') return 'workspace.inspector.facts.loanReceived';
  if (rol === 'repayment') return 'workspace.inspector.facts.loanRepayment';
  return 'workspace.inspector.facts.notApplicable';
}

export function hechosDeCredito(
  deuda: DeudaConPersona,
  { t, money, number }: Pick<InspectorFactsContext, 't' | 'money' | 'number'>,
): InspectorFact[] {
  const hechos: InspectorFact[] = [[t('workspace.inspector.facts.creditCounterparty'), deuda.persona]];
  if (deuda.totalCuotas)
    hechos.push([
      t('workspace.inspector.facts.creditTerm'),
      t('workspace.inspector.facts.creditTermValue', { months: deuda.totalCuotas }),
    ]);
  if (deuda.totalCuotas && deuda.cuotaActual)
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
  hechos.push([t('workspace.inspector.facts.creditOutstanding'), money(deuda.pendiente)]);
  return hechos;
}
