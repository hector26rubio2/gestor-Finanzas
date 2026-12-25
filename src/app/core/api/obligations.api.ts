import { inject, Injectable } from '@angular/core';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { API_ROUTES } from './api-routes';
import { ApiMovement } from './ledger.api';
import { ApiLinkRef, ApiMoney } from './shared-api-types';

export const OBLIGATION_DIRECTION = { receivable: 1, payable: 2 } as const;
export const LOAN_PRODUCT = { informal: 0, personal: 1, mortgage: 2, vehicle: 3, education: 4, other: 5 } as const;
export const LOAN_CARD_MODE = { purchase: 1, cashAdvance: 2 } as const;

export type LoanProductKey = keyof typeof LOAN_PRODUCT;
export type LoanCardModeKey = keyof typeof LOAN_CARD_MODE;

export interface CreateLoanBody {
  category?: string;
  date: string;
  direction: (typeof OBLIGATION_DIRECTION)[keyof typeof OBLIGATION_DIRECTION];
  counterparty: string;
  amount: ApiMoney;
  account?: string;
  card?: string;
  cardMode?: (typeof LOAN_CARD_MODE)[LoanCardModeKey];
  product: (typeof LOAN_PRODUCT)[LoanProductKey];
  monthlyRate?: number;
  lateMonthlyRate?: number;
  termMonths?: number;
  description?: string;
  idempotencyKey: string;
  borrowedCard?: boolean;
  borrowedCardName?: string;
  rate?: string;
  rateAsOf?: string;
}

export interface RegisterPaymentBody {
  date: string;
  amount: ApiMoney;
  account: string;
  principal?: ApiMoney;
  interest?: ApiMoney;
  note?: string;
  idempotencyKey: string;
  capitalPrepayment?: CapitalPrepaymentSelectionBody;
  lateInterestQuote?: string;
  category?: string;
  rate?: string;
  rateAsOf?: string;
}

export interface ApiDebtPaymentPreview {
  lateInterest: ApiMoney;
  registeredInterest: ApiMoney;
  principal: ApiMoney;
  remainingLateInterest: ApiMoney;
  total: ApiMoney;
  acceptedQuote: string;
  minimumBeforeCapital?: ApiMoney;
  eligibleCapitalExtra?: ApiMoney;
  warning?: string | null;
}

export interface CapitalPrepaymentSelectionBody {
  mode: 1 | 2;
  expectedPrincipal: ApiMoney;
  includeRegularPayment?: boolean;
}

export interface ApiCapitalPrepaymentOption {
  remainingPayments: number;
  regularPayment: ApiMoney;
  lastPayment: ApiMoney;
  interestTotal: ApiMoney;
}

export interface ApiCapitalPrepaymentPreview {
  outstandingPrincipal: ApiMoney;
  outstandingInterest: ApiMoney;
  remainingPrincipal: ApiMoney;
  nextPayment: string;
  reduceTerm: ApiCapitalPrepaymentOption;
  reducePayment: ApiCapitalPrepaymentOption;
  ordinaryPayment?: ApiMoney | null;
  extraPrincipal?: ApiMoney | null;
}

export interface ApiCapitalSchedule {
  entryId: string;
  appliedOn: string;
  firstPayment: string;
  mode: 1 | 2;
  principalAfter: ApiMoney;
  plan: ApiCapitalPrepaymentOption;
}

export interface UpdateObligationTermsBody {
  product: (typeof LOAN_PRODUCT)[LoanProductKey];
  monthlyRate?: number;
  lateMonthlyRate?: number;
  useOrdinaryLateRate?: boolean;
  termMonths?: number;
}

export interface ApiObligationPayment {
  obligation: { id: string };
  movement: ApiMovement;
}

export interface ApiLoan {
  obligation: { id: string; counterparty: ApiLinkRef; dueOn: string | null };
  terms: { product: number; monthlyRate: number | null; termMonths: number | null; cardMode: number | null };
  movements: readonly ApiMovement[];
}

export interface ApiObligation {
  id: string;
  counterparty: ApiLinkRef;
  direction: (typeof OBLIGATION_DIRECTION)[keyof typeof OBLIGATION_DIRECTION];
  currency: string;
  openedOn: string;
  dueOn: string | null;
  description: string | null;
  status: number;
  totalOutstanding: ApiMoney;
  interestOutstanding?: ApiMoney;
  entries?: readonly {
    id?: string;
    reversalOf?: string | null;
    reversedBy?: string | null;
    movement?: string | null;
    type: number;
    date: string;
    principalDelta: ApiMoney;
    interestDelta?: ApiMoney;
    lateInterestPaid?: ApiMoney;
    lateInterestAccrued?: ApiMoney;
    note?: string | null;
  }[];
  terms?: {
    product: number;
    monthlyRate: number | null;
    lateMonthlyRate?: number | null;
    lateMonthlyRateOverride?: number | null;
    termMonths: number | null;
    cardMode: number | null;
    borrowedCard?: boolean;
    borrowedCardName?: string | null;
    capitalSchedule?: ApiCapitalSchedule | null;
  } | null;
  interestPolicies: readonly {
    effectiveFrom: string;
    policy: { kind: number; rate: { rate: string }; period: number };
  }[];
}

@Injectable({ providedIn: 'root' })
export class ObligationsApi {
  private readonly transport = inject(API_TRANSPORT);

  obligations() {
    return this.transport.request<readonly ApiObligation[]>({ method: 'GET', path: API_ROUTES.obligations });
  }

  registerPayment(obligationId: string, request: RegisterPaymentBody) {
    return this.transport.request<ApiObligationPayment>({
      method: 'POST',
      path: `${API_ROUTES.obligations}/${obligationId}/payments`,
      body: request,
    });
  }

  previsualizarAbonoCapital(
    obligationId: string,
    date: string,
    amount: ApiMoney,
    includeRegularPayment = false,
    lateInterestQuote?: string,
  ) {
    return this.transport.request<ApiCapitalPrepaymentPreview>({
      method: 'POST',
      path: `${API_ROUTES.obligations}/${obligationId}/capital-prepayment/preview`,
      body: { date, amount, includeRegularPayment, ...(lateInterestQuote ? { lateInterestQuote } : {}) },
    });
  }

  previsualizarPago(obligationId: string, date: string, amount: ApiMoney) {
    return this.transport.request<ApiDebtPaymentPreview>({
      method: 'POST',
      path: API_ROUTES.obligations + '/' + encodeURIComponent(obligationId) + '/payment/preview',
      body: { date, amount },
    });
  }

  actualizarCondiciones(obligationId: string, request: UpdateObligationTermsBody) {
    return this.transport.request<ApiLoan>({
      method: 'PATCH',
      path: `${API_ROUTES.obligations}/${obligationId}/terms`,
      body: request,
    });
  }

  createLoan(request: CreateLoanBody) {
    return this.transport.request<ApiLoan>({ method: 'POST', path: API_ROUTES.loans, body: request });
  }
}
