import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TransportFalso } from '@testing/transport-falso';
import { ExchangeRatesApi } from './exchange-rates.api';

const tasa = { from: 'USD', to: 'COP', rate: '4012.123456789012', asOf: '2026-10-01', source: 'provider' };

function montar(transport: TransportFalso) {
  TestBed.configureTestingModule({ providers: [transport.proveedor()] });
  return TestBed.inject(ExchangeRatesApi);
}

describe('ExchangeRatesApi', () => {
  it('pide la tasa del par en la fecha dada y conserva el decimal como texto', async () => {
    const transport = new TransportFalso().responder('GET /api/v1/exchange-rates', { body: tasa });

    const recibida = await firstValueFrom(
      montar(transport).exchangeRate({ from: 'USD', to: 'COP', date: '2026-10-01' }),
    );

    expect(recibida.rate).toBe('4012.123456789012');
    expect(transport.peticiones[0].params).toEqual({ from: 'USD', to: 'COP', date: '2026-10-01' });
  });

  it('guarda la corrección manual con PUT y la tasa como texto', async () => {
    const transport = new TransportFalso().responder('PUT /api/v1/exchange-rates', {
      body: { ...tasa, source: 'manual' },
    });
    const cuerpo = { from: 'USD', to: 'COP', date: '2026-10-01', rate: '4012.123456789012' };

    await firstValueFrom(montar(transport).setExchangeRate(cuerpo));

    expect(transport.peticiones[0].body).toEqual(cuerpo);
  });
});
