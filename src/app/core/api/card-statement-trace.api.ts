import { Injectable, inject } from '@angular/core';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { API_ROUTES } from './api-routes';
import type { ApiMoney } from './shared-api-types';

export interface ApiCardStatementPaymentTrace {
  readonly id: string;
  readonly paymentMovementId: string;
  readonly amountApplied: ApiMoney;
  readonly paymentDate: string;
  readonly effectiveDate: string;
  readonly linkedAt: string;
  readonly reversalMovementId?: string | null;
  readonly reversedOn?: string | null;
}

export interface RecordCardStatementTrace {
  readonly periodStart: string;
  readonly statementDate: string;
  readonly dueDate: string;
  readonly closingBalance: ApiMoney;
  readonly billedAmount: ApiMoney;
  readonly minimumPayment: ApiMoney;
}

export interface ApiCardStatementTrace extends RecordCardStatementTrace {
  readonly id: string;
  readonly cardId: string;
  readonly confirmedApplied: ApiMoney;
  readonly uncovered: ApiMoney;
  readonly recordedAt: string;
  readonly payments: readonly ApiCardStatementPaymentTrace[];
  readonly cancelledAt?: string | null;
  readonly cancellationReason?: string | null;
}

export interface ApplyCardStatementPaymentTrace {
  readonly paymentMovementId: string;
  readonly amountApplied: ApiMoney;
  readonly effectiveDate: string;
}

@Injectable({ providedIn: 'root' })
export class CardStatementTraceApi {
  private readonly transport = inject(API_TRANSPORT);
  private ruta(id: string) {
    return API_ROUTES.card(id) + '/statements';
  }

  cardStatements(cardId: string) {
    return this.transport.request<readonly ApiCardStatementTrace[]>({ method: 'GET', path: this.ruta(cardId) });
  }

  recordCardStatement(cardId: string, body: RecordCardStatementTrace) {
    return this.transport.request<ApiCardStatementTrace, RecordCardStatementTrace>({
      method: 'POST',
      path: this.ruta(cardId),
      body,
    });
  }

  cancelCardStatement(cardId: string, statementId: string, reason: string) {
    return this.transport.request<ApiCardStatementTrace, { reason: string }>({
      method: 'POST',
      path: this.ruta(cardId) + '/' + encodeURIComponent(statementId) + '/cancel',
      body: { reason },
    });
  }

  applyCardStatementPayment(cardId: string, statementId: string, body: ApplyCardStatementPaymentTrace) {
    return this.transport.request<ApiCardStatementTrace, ApplyCardStatementPaymentTrace>({
      method: 'POST',
      path: this.ruta(cardId) + '/' + encodeURIComponent(statementId) + '/payments',
      body,
    });
  }
}
