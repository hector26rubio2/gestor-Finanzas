import { inject, Injectable } from '@angular/core';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { API_ROUTES } from './api-routes';
import { ApiLinkRef, ApiMoney } from './shared-api-types';

export interface ApiCard {
  id: string;
  name: string;
  currency: string;
  creditLimit: ApiMoney;
  cycle: { statementDay: number; paymentDueDay: number };
  terms?: {
    purchaseApr?: { rate?: string | number | null } | null;
    paymentPriority?: readonly number[] | null;
    foreignPaymentPriority?: readonly number[] | null;
    monthlyFee?: ApiMoney | null;
    dualCurrency?: boolean | null;
    applyPaymentPriority?: boolean | null;
    chargesInterestOnSingleInstallment?: boolean | null;
  } | null;
  issuer: string | null;
  lastFour: string | null;
  isActive: boolean;
  createdAt: string;
  issuerEntity?: ApiLinkRef | null;
}

@Injectable({ providedIn: 'root' })
export class CardsApi {
  private readonly transport = inject(API_TRANSPORT);

  cards() {
    return this.transport.request<readonly ApiCard[]>({ method: 'GET', path: API_ROUTES.cards });
  }

  createCard(request: {
    name: string;
    currency: string;
    creditLimit: ApiMoney;
    cycle: { statementDay: number; paymentDueDay: number };
    terms: unknown;
    issuer?: string | null;
    lastFour?: string | null;
    issuerEntity?: string | null;
  }) {
    return this.transport.request<ApiCard>({ method: 'POST', path: API_ROUTES.cards, body: request });
  }

  updateCard(
    id: string,
    request: {
      name: string;
      creditLimit: ApiMoney;
      cycle: { statementDay: number; paymentDueDay: number };
      terms: unknown;
      issuer: string | null;
      lastFour: string | null;
      isActive: boolean;
      issuerEntity?: string | null;
    },
  ) {
    return this.transport.request<ApiCard>({ method: 'PUT', path: API_ROUTES.card(id), body: request });
  }

  cardStatus(id: string, asOf?: string) {
    return this.transport.request<unknown>({ method: 'GET', path: API_ROUTES.cardStatus(id), params: { asOf } });
  }
}
