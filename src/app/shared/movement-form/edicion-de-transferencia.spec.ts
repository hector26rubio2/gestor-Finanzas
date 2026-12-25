import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { P } from '@core/modelo';
import { AppStore, type Movement } from '@core/state';
import { MovementKind } from '@core/utils/movement-kinds';
import { datosDe } from '@testing/datos-de-prueba';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import { MovementFormComponent } from './movement-form';

const salida: Movement = {
  id: 'salida',
  operacionId: 'op-1',
  date: '2026-12-09',
  description: 'A efectivo',
  accountId: 'origen',
  category: '',
  kind: 'expense',
  movementSubtype: 'transfer',
  amount: -50000,
  status: 'confirmed',
};
const entrada: Movement = { ...salida, id: 'entrada', accountId: 'destino', kind: 'income', amount: 50000 };

const pataDeApi = (pata: Movement, kind: number) => ({
  id: pata.id,
  date: pata.date,
  kind,
  effect: 0,
  flow: pata.amount > 0 ? 1 : 2,
  amount: { original: { amount: '50000', currency: 'COP' }, base: { amount: '50000', currency: 'COP' }, rate: '1' },
  links: { account: pata.accountId, operation: 'op-1' },
  linkNames: {},
  origin: 0,
  description: pata.description,
  createdAt: '2026-12-09T00:00:00Z',
});

async function editar(pata: Movement, cargados: Movement[], remotos: unknown[] = []) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      pantallaDe('expandido'),
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      {
        provide: FinanceApiClient,
        useValue: { dashboard: vi.fn(() => of(null)), movements: vi.fn(() => of({ items: remotos })) },
      },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.user.set({
    ...USUARIO_DE_PRUEBA,
    capabilities: [P.movimientos.ver, P.movimientos.crear, P.movimientos.transferencias.crear],
  });
  store.remoteState.set('ready');
  datosDe({
    accounts: [
      { id: 'origen', name: 'Ahorros', type: 'savings', currency: 'COP', openingBalance: 0 },
      { id: 'destino', name: 'Efectivo', type: 'cash', currency: 'COP', openingBalance: 0 },
    ],
    movements: cargados,
  }).aplicarEn(store);
  store.form.set({ kind: pata.kind, accountId: pata.accountId, movement: pata });
  const fixture = TestBed.createComponent(MovementFormComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { f: fixture.componentInstance.f, store };
}

async function esperarTransferencia(montaje: Awaited<ReturnType<typeof editar>>) {
  await vi.waitFor(() => expect(montaje.f.model.id).toBe('salida'));
  const { model } = montaje.f;
  expect(model.kind).toBe('expense');
  expect(model.operationType).toBe('transfer');
  expect(model.accountId).toBe('origen');
  expect(model.targetId).toBe('destino');
  expect(montaje.store.movimiento(model.id)?.accountId).toBe('origen');
}

describe('formulario de movimiento: editar una transferencia', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('la pata de salida abre la transferencia con origen y destino', async () => {
    await esperarTransferencia(await editar(salida, [salida, entrada]));
  });

  it('la pata de entrada abre la misma transferencia', async () => {
    await esperarTransferencia(await editar(entrada, [salida, entrada]));
  });

  it('si la otra pata no está cargada la busca en el servidor', async () => {
    await esperarTransferencia(
      await editar(
        entrada,
        [entrada],
        [pataDeApi(salida, MovementKind.transferOut), pataDeApi(entrada, MovementKind.transferIn)],
      ),
    );
  });
});
