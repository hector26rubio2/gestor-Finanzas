import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { type ApiExchangeRate, ExchangeRatesApi } from '@core/api/exchange-rates.api';
import { ApiRequestError } from '@core/http/api-http-client';
import { P } from '@core/session/permissions';
import { RUNTIME_CONFIG } from '@core/session/runtime';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import { AppStore } from './store';
import { precargaDeTasa, TasaDeCambio } from './tasa-de-cambio';

const par = { from: 'USD', to: 'COP', date: '2026-10-01' };
const otroPar = { ...par, date: '2026-10-02' };

const tasa = (sobre: Partial<ApiExchangeRate> = {}): ApiExchangeRate => ({
  from: 'USD',
  to: 'COP',
  rate: '4012.5',
  asOf: '2026-10-01',
  source: 'provider',
  ...sobre,
});

const rechazo = (status: number, code: string) => throwError(() => new ApiRequestError(status, { code }));

function montar(api: Partial<ExchangeRatesApi>, permisos: readonly string[] = [P.movimientos.crear]) {
  TestBed.configureTestingModule({
    providers: [
      TasaDeCambio,
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      { provide: ExchangeRatesApi, useValue: api },
    ],
  });
  TestBed.inject(AppStore).user.set({ ...USUARIO_DE_PRUEBA, capabilities: [...permisos] });
  return TestBed.inject(TasaDeCambio);
}

describe('TasaDeCambio: consulta', () => {
  it('carga la tasa del par y la fecha, indicando que está cargando', () => {
    const respuesta = new Subject<ApiExchangeRate>();
    const exchangeRate = vi.fn(() => respuesta);
    const servicio = montar({ exchangeRate });

    servicio.consultar(par);
    expect(servicio.consulta().fase).toBe('cargando');
    respuesta.next(tasa());

    expect(servicio.consulta()).toEqual({ fase: 'lista', par, tasa: tasa() });
    expect(exchangeRate).toHaveBeenCalledWith(par);
  });

  it('no repite la petición del mismo par y vuelve a pedir al cambiar la fecha', () => {
    const exchangeRate = vi.fn(() => of(tasa()));
    const servicio = montar({ exchangeRate });

    servicio.consultar(par);
    servicio.consultar({ ...par });
    servicio.consultar(otroPar);

    expect(exchangeRate).toHaveBeenCalledTimes(2);
  });

  it('una respuesta tardía del par anterior no pisa la actual', () => {
    const vieja = new Subject<ApiExchangeRate>();
    const nueva = new Subject<ApiExchangeRate>();
    const servicio = montar({ exchangeRate: vi.fn().mockReturnValueOnce(vieja).mockReturnValueOnce(nueva) });

    servicio.consultar(par);
    servicio.consultar(otroPar);
    nueva.next(tasa({ rate: '4100' }));
    vieja.next(tasa({ rate: '3000' }));

    expect(servicio.consulta()).toMatchObject({ fase: 'lista', par: otroPar, tasa: { rate: '4100' } });
  });

  it('sin par queda inactiva y descarta lo que llegue después', () => {
    const respuesta = new Subject<ApiExchangeRate>();
    const servicio = montar({ exchangeRate: () => respuesta });

    servicio.consultar(par);
    servicio.consultar(null);
    respuesta.next(tasa());

    expect(servicio.consulta()).toEqual({ fase: 'inactiva' });
  });

  it.each([
    ['exchange_rate.date_unsupported', 'form.exchangeRate.error.dateUnsupported'],
    ['exchange_rate.currency_unsupported', 'form.exchangeRate.error.currencyUnsupported'],
    ['exchange_rate.provider_unavailable', 'form.exchangeRate.error.providerUnavailable'],
    ['exchange_rate.provider_disabled', 'form.exchangeRate.error.providerDisabled'],
    ['money.invalid_exchange_rate', 'form.exchangeRate.error.invalidRate'],
    ['money.invalid_currency', 'form.exchangeRate.error.invalidCurrency'],
    ['otro', 'form.exchangeRate.error.unavailable'],
  ])('ante %s queda sin dato con un mensaje propio', (code, clave) => {
    const servicio = montar({ exchangeRate: () => rechazo(422, code) });

    servicio.consultar(par);

    expect(servicio.consulta()).toEqual({ fase: 'sinDato', par, clave });
  });

  it('tras un error sigue atendiendo las siguientes consultas', () => {
    const servicio = montar({
      exchangeRate: vi
        .fn()
        .mockReturnValueOnce(rechazo(422, 'exchange_rate.date_unsupported'))
        .mockReturnValueOnce(of(tasa())),
    });

    servicio.consultar(par);
    servicio.consultar(otroPar);

    expect(servicio.consulta().fase).toBe('lista');
  });

  it('sin permiso para consultar no llama a la API', () => {
    const exchangeRate = vi.fn(() => of(tasa()));
    const servicio = montar({ exchangeRate }, [P.movimientos.ver]);

    servicio.consultar(par);

    expect(exchangeRate).not.toHaveBeenCalled();
    expect(servicio.consulta().fase).toBe('sinDato');
  });

  it('con solo el permiso de listar monedas consulta pero no corrige', () => {
    const servicio = montar({ exchangeRate: () => of(tasa()) }, [P.sesion.monedas.listar]);

    servicio.consultar(par);

    expect(servicio.consulta().fase).toBe('lista');
    expect(servicio.puedeCorregir()).toBe(false);
  });
});

describe('TasaDeCambio: corrección manual', () => {
  it('guarda la tasa del par actual y la deja como manual', async () => {
    const manual = tasa({ rate: '4200.25', source: 'manual' });
    const setExchangeRate = vi.fn(() => of(manual));
    const servicio = montar({ exchangeRate: () => rechazo(422, 'exchange_rate.date_unsupported'), setExchangeRate });
    servicio.consultar(par);

    await expect(servicio.corregir('4200.25')).resolves.toEqual(manual);

    expect(setExchangeRate).toHaveBeenCalledWith({ ...par, rate: '4200.25' });
    expect(servicio.consulta()).toEqual({ fase: 'lista', par, tasa: manual });
  });

  it('si el guardado falla conserva la consulta y expone el motivo', async () => {
    const servicio = montar({
      exchangeRate: () => of(tasa()),
      setExchangeRate: () => rechazo(400, 'money.invalid_exchange_rate'),
    });
    servicio.consultar(par);

    await expect(servicio.corregir('0')).resolves.toBeNull();

    expect(servicio.errorAlGuardar()).toBe('form.exchangeRate.error.invalidRate');
    expect(servicio.consulta()).toMatchObject({ fase: 'lista', tasa: { source: 'provider' } });
    expect(servicio.guardando()).toBe(false);
  });

  it('un guardado que termina después de cambiar de fecha no pisa la consulta nueva', async () => {
    const guardado = new Subject<ApiExchangeRate>();
    const servicio = montar({
      exchangeRate: (pedido) => of(tasa({ asOf: pedido.date })),
      setExchangeRate: () => guardado,
    });
    servicio.consultar(par);
    const pendiente = servicio.corregir('4200');

    servicio.consultar(otroPar);
    guardado.next(tasa({ rate: '4200', source: 'manual' }));
    guardado.complete();
    await pendiente;

    expect(servicio.consulta()).toMatchObject({ par: otroPar, tasa: { source: 'provider' } });
  });

  it('sin permiso de corrección no llama a la API', async () => {
    const setExchangeRate = vi.fn();
    const servicio = montar({ exchangeRate: () => of(tasa()), setExchangeRate }, [P.sesion.monedas.listar]);
    servicio.consultar(par);

    await expect(servicio.corregir('4200')).resolves.toBeNull();

    expect(setExchangeRate).not.toHaveBeenCalled();
  });
});

describe('precargaDeTasa', () => {
  const lista = { fase: 'lista' as const, par, tasa: tasa({ rate: '4012.123456789012' }) };
  const cargando = { fase: 'cargando' as const, par };
  const sinDato = { fase: 'sinDato' as const, par, clave: 'x' };

  it('rellena un campo vacío con la tasa y su texto exacto', () => {
    expect(precargaDeTasa({ exchangeRate: null }, lista)).toEqual({
      exchangeRate: Number('4012.123456789012'),
      exchangeRateExact: '4012.123456789012',
      exchangeRatePrefilled: true,
    });
  });

  it('no toca un valor escrito o guardado', () => {
    expect(precargaDeTasa({ exchangeRate: 3900 }, lista)).toBeNull();
    expect(precargaDeTasa({ exchangeRate: 3900 }, sinDato)).toBeNull();
    expect(
      precargaDeTasa({ exchangeRate: 3900, exchangeRateExact: '4000', exchangeRatePrefilled: true }, lista),
    ).toBeNull();
  });

  it.each([cargando, sinDato])('vacía la tasa precargada de otro par cuando no hay dato ($fase)', (consulta) => {
    expect(
      precargaDeTasa({ exchangeRate: 4000, exchangeRateExact: '4000', exchangeRatePrefilled: true }, consulta),
    ).toEqual({ exchangeRate: null, exchangeRateExact: undefined, exchangeRatePrefilled: false });
  });

  it('sin dato nunca asume una tasa', () => {
    expect(precargaDeTasa({ exchangeRate: null }, sinDato)?.exchangeRate).toBeNull();
  });
});
