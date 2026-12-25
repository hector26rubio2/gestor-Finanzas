import { type Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { type Compromiso, CompromisosService } from '@core/compromisos';
import { P } from '@core/modelo';
import { AppStore } from '@core/state';
import { MovementKind } from '@core/utils';
import { CuotasDeTarjetas } from './cuotas-de-tarjetas.service';

const pesos = (amount: string) => ({ amount, currency: 'COP' });
const compra = {
  id: 'compra',
  date: '2026-12-02',
  kind: MovementKind.cardPurchase,
  effect: 2,
  flow: 2,
  amount: { original: pesos('300000'), base: pesos('300000'), rate: '1' },
  links: { card: 't1' },
  linkNames: {},
  origin: 0,
  description: 'Televisor',
  createdAt: '2026-12-02T00:00:00Z',
  installments: 3,
  paidInstallments: 0,
};

async function montar() {
  TestBed.configureTestingModule({
    providers: [
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test' } },
      { provide: FinanceApiClient, useValue: { movements: () => of({ items: [compra], hasNext: false, total: 1 }) } },
    ] satisfies Provider[],
  });
  const store = TestBed.inject(AppStore);
  store.user.set({ id: 'u1', name: 'Ana', email: 'ana@example.test', capabilities: [P.movimientos.ver] });
  store.organization.set({ id: 'o1', name: 'Personal' });
  store.remoteState.set('ready');
  store.data.update((datos) => ({
    ...datos,
    accounts: [
      { id: 't1', name: 'Visa', type: 'credit', currency: 'COP', openingBalance: 0, dueDay: 20, annualRate: 0 },
    ],
    movements: [
      {
        id: 'compra',
        date: '2026-12-02',
        description: 'Televisor',
        accountId: 't1',
        category: 'Hogar',
        kind: 'expense',
        amount: -300_000,
        installmentTotal: 3,
        status: 'confirmed',
      },
    ],
  }));
  const cuotas = TestBed.inject(CuotasDeTarjetas);
  TestBed.runInInjectionContext(() => cuotas.solicitar());
  await vi.waitFor(() => {
    TestBed.tick();
    expect(cuotas.porTarjeta().get('t1')?.[0]).toBe(100_000);
  });
  return { cuotas, compromisos: TestBed.inject(CompromisosService) };
}

describe('CuotasDeTarjetas', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 10, 12));
  });
  afterEach(() => vi.useRealTimers());

  it('cobra una cuota por mes, también al cambiar de año, y nada cuando se acaban', async () => {
    const { cuotas, compromisos } = await montar();
    const pagos = compromisos.todos().filter((c) => c.tipo === 'pago-tarjeta' && c.monto !== null);

    const montos = pagos.slice(0, 4).map((pago) => [pago.fecha, cuotas.conCuotaDelMes(pago).monto]);

    expect(montos).toEqual([
      ['2026-12-20', 100_000],
      ['2027-01-20', 100_000],
      ['2027-02-20', 100_000],
      ['2027-03-20', null],
    ]);
  });

  it('no toca los compromisos que no son pagos de tarjeta', async () => {
    const { cuotas, compromisos } = await montar();
    const pago = compromisos.todos().find((c) => c.tipo === 'pago-tarjeta' && c.monto !== null)!;
    const recurrente: Compromiso = { ...pago, tipo: 'recurrente' };

    expect(cuotas.conCuotaDelMes(recurrente)).toBe(recurrente);
  });
});
