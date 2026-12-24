import { Component, signal } from '@angular/core';
import { pruebaRender } from '@testing/prueba-render';
import { TransportFalso } from '@testing/transport-falso';
import { describe, expect, it } from 'vitest';
import { crearHistoriaDeSaldos, type Rango } from './historia';

const rangos: Rango[] = [
  { start: '2026-10-01', end: '2026-10-31' },
  { start: '2026-11-01', end: '2026-11-30' },
];

@Component({ selector: 'fin-historia-de-prueba', template: '' })
class HistoriaDePrueba {
  readonly historia = crearHistoriaDeSaldos(signal(rangos));
}

const corte = (asOf: string, saldo: string, deuda: string) => ({
  asOf,
  accounts: [{ account: { id: 'a', name: 'Ahorros' }, balance: { amount: saldo, currency: 'COP' }, asOf }],
  cards: [{ card: { id: 'v', name: 'Visa' }, debt: { amount: deuda, currency: 'COP' } }],
});

describe('historia de saldos', () => {
  it('pide todos los cortes en una sola petición y los asigna por fecha', async () => {
    const transport = new TransportFalso().responder(/^GET \/api\/v1\/dashboard\/balances/, {
      body: [corte('2026-11-30', '900', '40'), corte('2026-10-31', '500', '70')],
    });
    const montado = pruebaRender(HistoriaDePrueba, { transport });
    montado.store.remoteState.set('ready');
    montado.cambios();
    await montado.estable();

    const pedidas = transport.peticiones.filter((p) => p.path.startsWith('/api/v1/dashboard'));
    expect(pedidas.map((p) => p.path)).toEqual(['/api/v1/dashboard/balances?dates=2026-10-31&dates=2026-11-30']);
    expect(montado.component.historia().map(({ available, debt }) => [available, debt])).toEqual([
      [500, 70],
      [900, 40],
    ]);
  });

  it('no suma saldos ni deudas de otra moneda', async () => {
    const enPesos = corte('2026-10-31', '500', '70');
    const enDolares = {
      accounts: [{ account: { id: 'u', name: 'Dólares' }, balance: { amount: '100', currency: 'USD' }, asOf: '' }],
      cards: [{ card: { id: 'w', name: 'Amex' }, debt: { amount: '30', currency: 'USD' } }],
    };
    const mixto = {
      ...enPesos,
      accounts: [...enPesos.accounts, ...enDolares.accounts],
      cards: [...enPesos.cards, ...enDolares.cards],
    };
    const transport = new TransportFalso().responder(/^GET \/api\/v1\/dashboard\/balances/, { body: [mixto] });
    const montado = pruebaRender(HistoriaDePrueba, { transport });
    montado.store.remoteState.set('ready');
    montado.cambios();
    await montado.estable();

    expect(montado.component.historia()[0]).toMatchObject({ available: 500, debt: 70 });
  });
});
