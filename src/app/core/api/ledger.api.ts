import { inject, Injectable } from '@angular/core';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { ApiMovementKindSpec, CashFlow, EconomicEffect, MovementKind } from '@core/utils/movement-kinds';
import { API_ROUTES } from './api-routes';
import {
  ApiConvertedMoney,
  ApiLinkRef,
  ApiMoney,
  ApiMovementPage,
  MovementQuery,
  periodRange,
} from './shared-api-types';

export type MovementKindValue = (typeof MovementKind)[keyof typeof MovementKind];
export type EconomicEffectValue = (typeof EconomicEffect)[keyof typeof EconomicEffect];
export type CashFlowValue = (typeof CashFlow)[keyof typeof CashFlow];

export interface CreateMovementLinks {
  operation?: string;
  account?: string;
  card?: string;
  category?: string;
  counterparty?: string;
  obligation?: string;
  recurrence?: string;
  position?: string;
  sharedPurchase?: string;
}

export interface CreateMovementBody {
  date: string;
  kind: MovementKindValue;
  effect: EconomicEffectValue;
  flow: CashFlowValue;
  amount: ApiMoney;
  links: CreateMovementLinks;
  rate?: string;
  rateAsOf?: string;
  description?: string;
  idempotencyKey: string;
  purchaseApr?: number;
  cardBucket?: number;
  installments?: number;
  time?: string;
}

export interface CreateTransferBody {
  category?: string;
  date: string;
  amount: ApiMoney;
  sourceAccount: string;
  destinationAccount: string;
  description?: string;
  idempotencyKey: string;
  rate?: string;
  rateAsOf?: string;
  destinationAmount?: ApiMoney;
  destinationRate?: string;
}

export interface ApiCardPaymentPart {
  bucket: number;
  amount: ApiMoney;
}

export interface CreateCardPaymentBody {
  category?: string;
  date: string;
  amount: ApiMoney;
  account: string;
  card: string;
  description?: string;
  idempotencyKey: string;
  rate?: string;
  rateAsOf?: string;
  allocation?: readonly ApiCardPaymentPart[];
  destinationAmount?: ApiMoney;
  destinationRate?: string;
}

export interface CreateCashAdvanceBody {
  category?: string;
  date: string;
  amount: ApiMoney;
  card: string;
  account: string;
  description?: string;
  idempotencyKey: string;
  installments?: number;
  apr?: number;
  rate?: string;
  rateAsOf?: string;
  destinationAmount?: ApiMoney;
  destinationRate?: string;
}

export interface ApiMovement {
  id: string;
  date: string;
  kind: number;
  effect: number;
  flow: number;
  amount: ApiConvertedMoney;
  links: Readonly<Record<string, string | null>>;
  linkNames: Readonly<Record<string, ApiLinkRef | null>>;
  origin: number;
  description: string | null;
  createdAt: string;
  recurrenceEvidence?: { readonly scheduledOn: string; readonly occurredOn: string } | null;
  reversalOf: string | null;
  reversedBy: string | null;
  purchaseApr: number | null;
  cardBucket?: number | null;
  installments?: number | null;
  paidInstallments?: number | null;
  paidCharge?: string | null;
  time?: string | null;
  allocation?: readonly ApiCardPaymentPart[] | null;
  othersShare?: ApiMoney | null;
}

export interface CreateBalanceTransferBody {
  date: string;
  amount: ApiMoney;
  destinationCard: string;
  sourceCard?: string;
  sourceObligation?: string;
  apr: number;
  installments: number;
  idempotencyKey: string;
  description?: string;
  rate?: string;
  destinationAmount?: ApiMoney;
  destinationRate?: string;
  confirmation?: string;
}
export interface ApiBalanceTransferPreview {
  sourceOutstanding: ApiMoney;
  sourcePrincipal?: ApiMoney | null;
  sourceInterest?: ApiMoney | null;
  destinationAmount: ApiMoney;
  confirmation: string;
}
export interface ApiOperation {
  id: string;
  kind: number;
  date: string;
  description: string | null;
  createdAt: string;
  legs: readonly ApiMovement[];
}

@Injectable({ providedIn: 'root' })
export class LedgerApi {
  private readonly transport = inject(API_TRANSPORT);

  movementKinds() {
    return this.transport.request<readonly ApiMovementKindSpec[]>({ method: 'GET', path: API_ROUTES.movementKinds });
  }

  movements(query: MovementQuery) {
    const range = query.period ? periodRange(query.period) : undefined;
    return this.transport.request<ApiMovementPage<ApiMovement>, unknown>({
      method: 'POST',
      path: API_ROUTES.movementSearch,
      body: {
        filter: {
          text: query.search || undefined,
          accounts: query.accountId ? [query.accountId] : undefined,
          range,
          ...query.filter,
        },
        page: { page: query.page, size: query.pageSize },
        sortBy: 0,
        direction: query.direction ?? 1,
        after: query.after,
      },
    });
  }

  monthlyMovementCounts(year: number) {
    return this.transport.request<readonly number[]>({
      method: 'GET',
      path: API_ROUTES.movementMonthlyCounts,
      params: { year },
    });
  }

  movement(id: string) {
    return this.transport.request<ApiMovement>({ method: 'GET', path: API_ROUTES.movement(id) });
  }

  createMovement(request: CreateMovementBody) {
    return this.transport.request<ApiMovement>({ method: 'POST', path: API_ROUTES.movements, body: request });
  }

  syncMovement(request: CreateMovementBody, expectativa: { organizationId: string; sessionInstance: string }) {
    return this.transport.request<ApiMovement>({
      method: 'POST',
      path: API_ROUTES.movementSync,
      body: request,
      headers: {
        'X-Organization-Id': expectativa.organizationId,
        'X-Finanzas-Session-Instance': expectativa.sessionInstance,
      },
    });
  }

  reclassifyMovement(id: string, request: { category: string | null; description: string | null }) {
    return this.transport.request<ApiMovement>({
      method: 'PUT',
      path: API_ROUTES.movementClassification(id),
      body: request,
    });
  }

  reverseMovement(id: string, request: { date: string; reason?: string | null }) {
    return this.transport.request<ApiMovement>({
      method: 'POST',
      path: API_ROUTES.movementReversal(id),
      body: request,
    });
  }

  correctMovement(id: string, request: { replacement: CreateMovementBody; reason?: string | null }) {
    return this.transport.request<ApiMovement>({
      method: 'POST',
      path: API_ROUTES.movementCorrection(id),
      body: request,
    });
  }

  createTransfer(request: CreateTransferBody) {
    return this.transport.request<ApiOperation>({ method: 'POST', path: API_ROUTES.transfers, body: request });
  }

  createCardPayment(request: CreateCardPaymentBody) {
    return this.transport.request<ApiOperation>({ method: 'POST', path: API_ROUTES.cardPayments, body: request });
  }

  previewBalanceTransfer(request: CreateBalanceTransferBody) {
    return this.transport.request<ApiBalanceTransferPreview>({
      method: 'POST',
      path: API_ROUTES.balanceTransferPreview,
      body: request,
    });
  }
  createBalanceTransfer(request: CreateBalanceTransferBody) {
    return this.transport.request<ApiOperation>({ method: 'POST', path: API_ROUTES.balanceTransfers, body: request });
  }
  createCashAdvance(request: CreateCashAdvanceBody) {
    return this.transport.request<ApiOperation>({ method: 'POST', path: API_ROUTES.cashAdvances, body: request });
  }
}
