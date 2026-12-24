import { inject, Injectable } from '@angular/core';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { API_ROUTES } from './api-routes';
import { ApiLinkRef, ApiMoney } from './shared-api-types';
import type { ApiMovement, CreateMovementBody } from './ledger.api';

export interface ApiRecurrence {
  id: string;
  name: string;
  kind: number;
  movementTemplate: number | null;
  amount: ApiMoney;
  target: Readonly<Record<string, string | null>>;
  sourceAccount: string | null;
  destinationAccount: string | null;
  schedule: {
    frequency: number;
    interval: number;
    start: string;
    end: string | null;
    dayOfMonth: number | null;
    dayOfWeek: number | null;
  };
  isActive: boolean;
  nextOccurrence: string | null;
  materializedOccurrences: readonly string[];
  createdAt: string;
}

export const FRECUENCIA_DE_RECURRENCIA: Readonly<Record<string, number | undefined>> = {
  weekly: 2,
  monthly: 3,
  yearly: 4,
};

export interface CreateRecurrenceBody {
  readonly name: string;
  readonly movementTemplate: number;
  readonly amount: ApiMoney;
  readonly target: Readonly<Record<string, string | null | undefined>>;
  readonly schedule: ApiRecurrence['schedule'];
}

export interface ApiProjectedOccurrence {
  recurrence: ApiLinkRef;
  occurrence: string;
  amount: ApiMoney;
  kind: number;
}

export interface ApiMaterialization {
  occurrence: string;
  operation: string | null;
  movements: readonly string[];
}

@Injectable({ providedIn: 'root' })
export class RecurrencesApi {
  private readonly transport = inject(API_TRANSPORT);

  recurrences() {
    return this.transport.request<readonly ApiRecurrence[]>({ method: 'GET', path: API_ROUTES.recurrences });
  }

  inactiveRecurrences() {
    return this.transport.request<readonly ApiRecurrence[]>({ method: 'GET', path: API_ROUTES.inactiveRecurrences });
  }

  reactivateRecurrence(id: string) {
    return this.transport.request<ApiRecurrence>({
      method: 'POST',
      path: API_ROUTES.recurrenceReactivation(id),
      body: {},
    });
  }

  createRecurrence(request: CreateRecurrenceBody) {
    return this.transport.request<ApiRecurrence>({ method: 'POST', path: API_ROUTES.recurrences, body: request });
  }

  registerRecurringMovement(movement: CreateMovementBody, schedule: ApiRecurrence['schedule']) {
    return this.transport.request<ApiMovement>({
      method: 'POST',
      path: API_ROUTES.recurringRegistration,
      body: { movement, schedule },
    });
  }

  updateRecurrence(id: string, request: Pick<ApiRecurrence, 'name' | 'amount' | 'schedule' | 'isActive'>) {
    return this.transport.request<ApiRecurrence>({ method: 'PUT', path: API_ROUTES.recurrence(id), body: request });
  }

  projectedCalendar(from: string, to: string) {
    return this.transport.request<readonly ApiProjectedOccurrence[]>({
      method: 'GET',
      path: API_ROUTES.projectedCalendar,
      params: { from, to },
    });
  }

  deleteRecurrence(id: string) {
    return this.transport.request<void>({ method: 'DELETE', path: API_ROUTES.recurrence(id) });
  }

  materializeRecurrence(
    id: string,
    request: { occurrence: string; amount?: ApiMoney | null; idempotencyKey?: string | null; occurredOn?: string },
  ) {
    return this.transport.request<ApiMaterialization>({
      method: 'POST',
      path: API_ROUTES.recurrenceMaterializations(id),
      body: request,
    });
  }
}
