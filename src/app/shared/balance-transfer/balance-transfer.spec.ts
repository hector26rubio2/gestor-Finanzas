import { describe, expect, it, vi } from 'vitest';
import { of, throwError, type Observable } from 'rxjs';
import { provideRouter } from '@angular/router';
import { BalanceTransferComponent } from './balance-transfer';
import { LedgerApi, type ApiOperation, type CreateBalanceTransferBody } from '@core/api/ledger.api';
import { FinanceApiClient } from '@core/api';
import { CAPABILITIES, FEATURES } from '@core/state';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { P } from '@core/modelo';
import { pruebaRender } from '@testing/prueba-render';
import { datosDe } from '@testing/datos-de-prueba';

const cuentas = ['origen', 'destino'].map((id) => ({
  id,
  name: id,
  currency: 'COP',
  openingBalance: 0,
  limit: 5000000,
  type: 'credit' as const,
}));
const vista = {
  sourceOutstanding: { amount: '1000000', currency: 'COP' },
  sourcePrincipal: null,
  sourceInterest: null,
  destinationAmount: { amount: '600000', currency: 'COP' },
  confirmation: 'token-vigente',
};
const op = {
  id: 'op',
  kind: 8,
  legs: [
    { effect: 0, links: { operation: 'op' } },
    { effect: 0, links: { operation: 'op' } },
  ],
} as unknown as ApiOperation;

function montar() {
  const permisos = new Set<string>([P.movimientos.crear, P.movimientos.creditos.crear, P.movimientos.pagos.crear]);
  const preview = vi.fn<(body: CreateBalanceTransferBody) => Observable<typeof vista>>(() => of(vista));
  const create = vi.fn<(body: CreateBalanceTransferBody) => Observable<ApiOperation>>(() => of(op));
  const refresh = vi.fn(async () => undefined);
  const t = pruebaRender(BalanceTransferComponent, {
    data: datosDe({ accounts: cuentas }),
    providers: [
      provideRouter([]) as never,
      { provide: CAPABILITIES, useValue: { allows: (p: string) => permisos.has(p) } },
      { provide: FEATURES, useValue: { enabled: () => true } },
      { provide: LedgerApi, useValue: { previewBalanceTransfer: preview, createBalanceTransfer: create } },
      { provide: FinanceApiClient, useValue: { obligations: () => of([]) } },
      { provide: RemoteBootstrap, useValue: { actualizarDatos: refresh } },
    ],
  });
  t.component.cambiar('destino', 'destino');
  t.component.cambiar('origen', 'origen');
  t.component.cambiar('importe', '600000');
  t.component.cambiar('cuotas', '6');
  return { ...t, preview, create, refresh, permisos };
}

describe('compra de cartera real', () => {
  it('exige tasa explícita incluso 0 y la vista previa no registra la operación', async () => {
    const t = montar();
    await t.component.previsualizar();
    expect(t.preview).not.toHaveBeenCalled();
    t.component.cambiar('apr', '0');
    await t.component.previsualizar();
    expect(t.preview).toHaveBeenCalledOnce();
    expect(t.create).not.toHaveBeenCalled();
    expect(t.component.previo()?.body).toMatchObject({
      sourceCard: 'origen',
      destinationCard: 'destino',
      amount: { amount: '600000', currency: 'COP' },
      apr: 0,
      installments: 6,
    });
    expect(t.store.data().movements).toHaveLength(0);
    await t.component.confirmar();
    expect(t.create).toHaveBeenCalledOnce();
    expect(t.refresh).toHaveBeenCalledOnce();
    expect(t.component.confirmado()).toBe(true);
    expect(t.store.data().movements).toHaveLength(0);
  });
  it('respuesta perdida no confirma ni modifica saldo y reintenta el mismo cuerpo', async () => {
    const t = montar();
    t.component.cambiar('apr', '0');
    await t.component.previsualizar();
    t.create.mockReturnValueOnce(throwError(() => new Error('red desconectada')));
    await t.component.confirmar();
    expect(t.component.confirmado()).toBe(false);
    expect(t.component.intentoIncierto()).toBe(true);
    const primera = t.create.mock.calls[0]?.[0];
    t.component.editar();
    expect(t.component.previo()).not.toBeNull();
    await t.component.confirmar();
    expect(t.create.mock.calls[1]?.[0]).toEqual(primera);
    expect(t.component.confirmado()).toBe(true);
  });
});
