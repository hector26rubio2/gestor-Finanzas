import { inject, Injectable } from '@angular/core';
import { EMPTY, defer, expand, map, reduce, throwError } from 'rxjs';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { API_ROUTES } from './api-routes';
import { ApiLinkRef, ApiMoney } from './shared-api-types';

export interface ApiSettlement {
  id: string;
  counterparty: ApiLinkRef;
  period: { start: string; end: string };
  cutOff: string;
  currency: string;
  openingBalance: ApiMoney;
  charges: ApiMoney;
  interest: ApiMoney;
  payments: ApiMoney;
  closingBalance: ApiMoney;
  issuedAt: string;
  cancelledAt?: string | null;
  cancelledBy?: string | null;
  cancellationReason?: string | null;
}

@Injectable({ providedIn: 'root' })
export class SettlementsApi {
  private readonly transport = inject(API_TRANSPORT);

  settlements(counterparty?: string, vigente = () => true) {
    type Pagina = { readonly items: readonly ApiSettlement[]; hasNext?: boolean; nextCursor?: string | null };
    return defer(() => {
      const cursores = new Set<string>();
      const pagina = (after?: string) =>
        !vigente()
          ? throwError(() => new Error('El contexto de consulta cambió.'))
          : this.transport
              .request<readonly ApiSettlement[] | Pagina>({
                method: 'GET',
                path: API_ROUTES.settlements,
                params: { counterparty, after },
              })
              .pipe(map((respuesta): Pagina => ('items' in respuesta ? respuesta : { items: respuesta })));
      return pagina().pipe(
        expand((respuesta) => {
          if (!respuesta.hasNext) return EMPTY;
          const cursor = respuesta.nextCursor;
          if (!cursor || cursores.has(cursor)) return throwError(() => new Error('Cursor de liquidaciones no válido.'));
          cursores.add(cursor);
          return pagina(cursor);
        }, 1),
        reduce((porId, respuesta) => {
          for (const corte of respuesta.items)
            if (!counterparty || corte.counterparty.id === counterparty) porId.set(corte.id, corte);
          return porId;
        }, new Map<string, ApiSettlement>()),
        map((porId) => [...porId.values()]),
      );
    });
  }

  cancelSettlement(id: string, reason: string) {
    return this.transport.request<ApiSettlement>({
      method: 'POST',
      path: API_ROUTES.cancelSettlement(id),
      body: { reason },
    });
  }

  issueSettlement(request: {
    counterparty: string;
    period: { start: string; end: string };
    cutOff: string;
    currency: string;
  }) {
    return this.transport.request<ApiSettlement>({ method: 'POST', path: API_ROUTES.settlements, body: request });
  }
}
