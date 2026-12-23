import type { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo/permissions';
import type { Account } from '@core/state';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { InspectorComponent } from './inspector';

const tarjeta: Account = {
  id: 'usd',
  name: 'Visa USD',
  type: 'credit',
  currency: 'USD',
  openingBalance: 0,
  limit: 2000,
};
const cuenta: Account = {
  id: 'ahorro-usd',
  name: 'Billetera USD',
  type: 'savings',
  currency: 'USD',
  openingBalance: 500,
};
const incompatible: Account = {
  id: 'ahorro-cop',
  name: 'Ahorros COP',
  type: 'savings',
  currency: 'COP',
  openingBalance: 500000,
};
const campo = (selector: string) => document.body.querySelector<HTMLInputElement>('[data-tour="' + selector + '"]')!;
const boton = () => document.body.querySelector<HTMLButtonElement>('[data-tour="abono-confirmar"]')!;
async function abrir(disponible: boolean, tarjetaSeleccionada = tarjeta, cuentas = [cuenta, incompatible]) {
  const transport = new TransportFalso()
    .responder(
      'GET /api/v1/exchange-rates',
      disponible
        ? { body: { from: 'USD', to: 'COP', rate: '4012.500000000001', asOf: '2026-12-01', source: 'provider' } }
        : { error: { status: 422, code: 'exchange_rate.date_unsupported' } },
    )
    .responder(/^POST \/api\/v1\/movements\/search/, { body: { items: [], hasNext: false } })
    .responder('GET /api/v1/cards/' + tarjetaSeleccionada.id + '/status', {
      body: {
        debt: { amount: '0', currency: tarjetaSeleccionada.currency },
        availableCredit: { amount: '2000', currency: tarjetaSeleccionada.currency },
        minimumPayment: { amount: '0', currency: tarjetaSeleccionada.currency },
      },
    })
    .responder('POST /api/v1/operations/card-payments', { error: { status: 400, detail: 'Rechazo sintético' } });
  const montado = pruebaRender(InspectorComponent, {
    session: sesionDe().conCapacidad(
      P.cuentas.ver,
      P.movimientos.ver,
      P.movimientos.pagos.crear,
      P.sesion.monedas.listar,
    ),
    data: datosDe({ accounts: [tarjetaSeleccionada, ...cuentas] }),
    providers: [provideRouter([{ path: '**', children: [] }]) as unknown as Provider],
    transport,
  });
  montado.store.inspect('card', tarjetaSeleccionada.id);
  montado.store.cardPaymentMode.set(true);
  for (let i = 0; i < 3; i++) {
    montado.cambios();
    await montado.estable();
  }
  montado.cambios();
  return montado;
}

describe('abono de tarjeta en moneda extranjera', () => {
  it('precarga una tasa disponible y conserva su valor exacto sin inventar una tasa unitaria', async () => {
    const montado = await abrir(true);
    const f = montado.component.f.tarjeta;
    expect(campo('abono-tasa')).not.toBeNull();
    expect(f.campoTasaDeAbono()).toMatchObject({ exchangeRateExact: '4012.500000000001', exchangeRatePrefilled: true });
    expect(f.opcionesDeOrigen().map((opcion) => opcion.value)).toEqual([cuenta.id, incompatible.id]);
    expect(f.cuentaDeOrigen()).toBe(cuenta.id);
    expect(boton().disabled).toBe(true); // sin un importe elegido
    f.cardPaymentAmount.set(100);
    montado.cambios();
    expect(boton().disabled).toBe(false);
  });
  it('si no hay tasa, espera la introducida por la persona y conserva el borrador cuando falla el POST', async () => {
    const montado = await abrir(false);
    const f = montado.component.f.tarjeta;
    f.cardPaymentAmount.set(99.75);
    f.motivoDeAbono.set('Abono de prueba USD');
    montado.cambios();
    expect(boton().disabled).toBe(true);
    expect(f.campoTasaDeAbono().exchangeRate).toBeNull();
    const tasa = campo('abono-tasa');
    tasa.value = '4100';
    tasa.dispatchEvent(new Event('input', { bubbles: true }));
    await montado.estable();
    montado.cambios();
    expect(f.campoTasaDeAbono().exchangeRate).toBe(4100);
    expect(boton().disabled).toBe(false);
    await f.confirmarAbono();
    await montado.estable();
    montado.cambios();
    expect(f.cardPaymentAmount()).toBe(99.75);
    expect(f.campoTasaDeAbono().exchangeRate).toBe(4100);
    expect(f.motivoDeAbono()).toBe('Abono de prueba USD');
    expect(montado.store.cardPaymentMode()).toBe(true);
  });
  it('COP a USD exige dos importes explícitos, impide diferencias y conserva asignación en destino', async () => {
    const montado = await abrir(false);
    const f = montado.component.f.tarjeta;
    f.cambiarOrigenDeAbono(incompatible.id);
    f.cardPaymentAmount.set(100.25);
    f.montoDeOrigen.set(400_999);
    f.campoTasaDeAbono.set({ exchangeRate: 4000 });
    montado.cambios();
    expect(campo('abono-monto-origen')).not.toBeNull();
    expect(campo('abono-tasa-origen')).toBeNull();
    expect(f.origenEnBase()).toBe(400999n);
    expect(f.destinoEnBase()).toBe(401000n);
    expect(boton().disabled).toBe(true);
    await f.confirmarAbono();
    expect(montado.transport.peticiones.some((p) => p.path === '/api/v1/operations/card-payments')).toBe(false);
    f.montoDeOrigen.set(401_000);
    montado.cambios();
    expect(boton().disabled).toBe(false);
    await f.confirmarAbono();
    const post = montado.transport.peticiones.find((p) => p.path === '/api/v1/operations/card-payments');
    expect(post?.body).toMatchObject({
      amount: { amount: '401000', currency: 'COP' },
      destinationAmount: { amount: '100.25', currency: 'USD' },
      destinationRate: '4000',
      rateAsOf: montado.store.hoy(),
    });
    expect(f.cardPaymentAmount()).toBe(100.25);
    expect(f.montoDeOrigen()).toBe(401_000);
    expect(montado.store.cardPaymentMode()).toBe(true);
  });
  it('USD a COP exige la tasa del origen y distingue el importe que amortiza la tarjeta', async () => {
    const montado = await abrir(false, { ...tarjeta, id: 'cop', currency: 'COP' });
    const f = montado.component.f.tarjeta;
    f.cambiarOrigenDeAbono(cuenta.id);
    f.cardPaymentAmount.set(410_000);
    f.montoDeOrigen.set(100);
    montado.cambios();
    await montado.estable();
    montado.cambios();
    expect(campo('abono-tasa')).toBeNull();
    expect(campo('abono-tasa-origen')).not.toBeNull();
    expect(boton().disabled).toBe(true);
    const origen = campo('abono-tasa-origen');
    origen.value = '4100';
    origen.dispatchEvent(new Event('input', { bubbles: true }));
    await montado.estable();
    montado.cambios();
    expect(f.origenEnBase()).toBe(410000n);
    expect(f.destinoEnBase()).toBe(410000n);
    expect(boton().disabled).toBe(false);
    await f.confirmarAbono();
    const post = montado.transport.peticiones.find((p) => p.path === '/api/v1/operations/card-payments');
    expect(post?.body).toMatchObject({
      amount: { amount: '100', currency: 'USD' },
      rate: '4100',
      destinationAmount: { amount: '410000', currency: 'COP' },
      rateAsOf: montado.store.hoy(),
    });
    expect(post?.body).not.toHaveProperty('destinationRate');
  });

  it('dos monedas distintas de base requieren ambas tasas y la igualdad exacta de los equivalentes', async () => {
    const eur: Account = { ...cuenta, id: 'eur', currency: 'EUR', name: 'Cuenta EUR' };
    const montado = await abrir(false, tarjeta, [cuenta, eur]);
    const f = montado.component.f.tarjeta;
    f.cambiarOrigenDeAbono(eur.id);
    f.cardPaymentAmount.set(100);
    f.montoDeOrigen.set(80);
    montado.cambios();
    await montado.estable();
    montado.cambios();
    expect(campo('abono-tasa')).not.toBeNull();
    expect(campo('abono-tasa-origen')).not.toBeNull();
    f.campoTasaDeOrigen.set({ exchangeRate: 5000 });
    montado.cambios();
    expect(boton().disabled).toBe(true);
    f.campoTasaDeAbono.set({ exchangeRate: 4000 });
    montado.cambios();
    expect(boton().disabled).toBe(false);
    await f.confirmarAbono();
    expect(montado.transport.peticiones.find((p) => p.path === '/api/v1/operations/card-payments')?.body).toMatchObject(
      {
        amount: { amount: '80', currency: 'EUR' },
        rate: '5000',
        destinationAmount: { amount: '100', currency: 'USD' },
        destinationRate: '4000',
        rateAsOf: montado.store.hoy(),
      },
    );
  });
});
