import { sumBy } from '@core/utils/money';
export interface Movement {
  id: string;
  date: string;
  registradoEl?: string;
  evidenciaDeRecurrencia?: { readonly fechaEsperada: string; readonly fechaOcurrida: string };
  hora?: string;
  description: string;
  accountId: string;
  accountName?: string;
  inversionId?: string;
  entidadDeInversion?: { id: string; nombre: string };
  movimientoDeInversion?: { id: string; nombre?: string; sentido: 'aporte' | 'retiro' };
  category: string;
  kind: 'income' | 'expense' | 'payment';
  effect?: 'income' | 'expense' | 'neutral';
  anulado?: boolean;
  esReverso?: boolean;
  operacionId?: string;
  compraCompartidaId?: string;
  tipoApi?: number;
  personaId?: string;
  sinFlujo?: boolean;
  amount: number;
  parteAjena?: number;
  status: 'confirmed' | 'pending';
  person?: string;
  ownership?: 'own' | 'loaned';
  recurring?: boolean;
  recurrence?: 'weekly' | 'monthly' | 'yearly';
  installmentCurrent?: number;
  paidInstallments?: number;
  cargoPagado?: string;
  installmentTotal?: number;
  purchaseApr?: number;
  cardBucket?: number;
  desglose?: readonly { readonly concepto: number; readonly monto: number }[];
  obligationId?: string;
  recurrenceId?: string;
  loanRole?: 'lent' | 'borrowed' | 'repayment' | 'charge';
  loanProduct?: 'personal' | 'mortgage' | 'vehicle' | 'education' | 'other';
  movementSubtype?: 'transfer' | 'advance' | 'balanceTransfer';
  originalCurrency?: string;
  originalAmount?: number;
  exchangeRate?: number;
  exchangeRateExact?: string;
}

export interface Account {
  id: string;
  name: string;
  type: 'savings' | 'checking' | 'cash' | 'wallet' | 'other' | 'credit';
  currency: string;
  openingBalance: number;
  limit?: number;
  lastFour?: string;
  isDefault?: boolean;
  color?: string;
  institution?: string;
  cutDay?: number;
  dueDay?: number;
  exchangeRate?: number;
  annualRate?: number;
  issuerId?: string;
  chargesInterestOnSingleInstallment?: boolean;
  paymentPriority?: readonly number[];
  foreignPaymentPriority?: readonly number[];
  monthlyFee?: number;
  dualCurrency?: boolean;
  applyPaymentPriority?: boolean;
}

export type PersonRelationship = 'Familia' | 'Amistad' | 'Trabajo' | 'Cliente' | 'Proveedor' | 'Otro';

export type PersonKind = 'person' | 'institution';

export interface DeudaEnOtraMoneda {
  currency: string;
  owed: number;
  owing: number;
}
export interface Person {
  id: string;
  isActive?: boolean;
  name: string;
  kind?: PersonKind;
  owed: number;
  owing: number;
  otherCurrencies?: readonly DeudaEnOtraMoneda[];
  relationship?: PersonRelationship;
  email?: string;
  averagePaymentDays?: number;
  paymentDelayDeviation?: number;
  latePayments?: number;
}
export interface Investment {
  id: string;
  isActive?: boolean;
  name: string;
  type: string;
  value: number;
  cost: number;
  currency: string;
  institution?: string;
  institutionId?: string;
  symbol?: string;
  netContributions: number;
  valuedAt?: string;
  sinValoracion: boolean;
  units?: number;
  risk?: 'Bajo' | 'Medio' | 'Alto';
  liquidity?: 'Inmediata' | 'Programada' | 'Al vencimiento';
  maturityDate?: string;
  annualRate?: number;
  fees?: number;
}
export interface AuditEvent {
  id: string;
  createdAt: string;
  actor: string;
  action: string;
  module: string;
  entityType: string;
  entityId: string;
  result: 'Exitoso' | 'Rechazado';
}
export interface AppNotification {
  id: string;
  kind: string;
  title: string;
  detail: string;
  read: boolean;
  createdAt: string;
}
export interface ViewData {
  movements: Movement[];
  accounts: Account[];
  people: Person[];
  investments: Investment[];
  auditEvents: AuditEvent[];
  featureFlags: Record<string, boolean>;
}

export function createEmptyData(): ViewData {
  return {
    movements: [],
    accounts: [],
    people: [],
    investments: [],
    auditEvents: [],
    featureFlags: {},
  };
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  capabilities: string[];
  photoUrl?: string;
}

export function accountBalance(account: Account, movements: Movement[]): number {
  return (
    account.openingBalance +
    sumBy(
      movements.filter((movement) => movement.accountId === account.id && movement.status === 'confirmed'),
      (movement) => movement.amount,
    )
  );
}
