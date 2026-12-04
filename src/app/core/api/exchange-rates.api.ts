import { inject, Injectable } from '@angular/core';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { API_ROUTES } from './api-routes';
import type { EsquemaApi } from './generado/esquemas';

export type OrigenDeTasa = 'provider' | 'manual';

export interface ParDeTasa {
  readonly from: string;
  readonly to: string;
  readonly date: string;
}

export type ApiExchangeRate = Omit<EsquemaApi<'ExchangeRateDto'>, 'source'> & { source: OrigenDeTasa };

@Injectable({ providedIn: 'root' })
export class ExchangeRatesApi {
  private readonly transport = inject(API_TRANSPORT);

  exchangeRate({ from, to, date }: ParDeTasa) {
    return this.transport.request<ApiExchangeRate>({
      method: 'GET',
      path: API_ROUTES.exchangeRates,
      params: { from, to, date },
    });
  }

  setExchangeRate(request: ParDeTasa & { rate: string }) {
    return this.transport.request<ApiExchangeRate>({ method: 'PUT', path: API_ROUTES.exchangeRates, body: request });
  }
}
