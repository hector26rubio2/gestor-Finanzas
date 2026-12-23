import { describe, expect, it, vi } from 'vitest';
import { P } from '@core/modelo';
import { SaldosService } from '@core/session/saldos.service';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { CuentasInactivasComponent } from './cuentas-inactivas';

const cuenta = {
  id: 'i1',
  name: 'Ahorros desactivada',
  kind: 3,
  currency: 'COP',
  institution: 'Banco',
  lastFour: null,
  isDefault: false,
  isActive: false,
  createdAt: '',
};
const tarjeta = {
  id: 't1',
  name: 'Visa desactivada',
  currency: 'COP',
  creditLimit: { amount: '1000000', currency: 'COP' },
  cycle: { statementDay: 21, paymentDueDay: 8 },
  terms: { purchaseApr: { rate: '0.25' }, cashAdvanceApr: { rate: '0.3' }, dualCurrency: true },
  issuer: 'Banco',
  lastFour: '0000',
  isActive: false,
  createdAt: '',
};

async function montar(permisos: string[], transport = new TransportFalso()) {
  const refrescar = vi.fn().mockResolvedValue(undefined);
  const prueba = pruebaRender(CuentasInactivasComponent, {
    session: sesionDe()
      .sinCapacidades()
      .conCapacidad(...permisos),
    data: datosDe({ accounts: [] }),
    transport,
    providers: [{ provide: SaldosService, useValue: { refrescar } }],
  });
  prueba.store.organization.set({ id: 'org', name: 'Personal' });
  prueba.cambios();
  return { ...prueba, refrescar };
}

describe('Cuentas desactivadas, panel separado del catalogo activo', () => {
  it('carga solo al abrir y no incorpora una cuenta inactiva a saldos ni selectores', async () => {
    const transport = new TransportFalso().responder('GET /api/v1/accounts', { body: [cuenta] });
    const prueba = await montar([P.cuentas.ver], transport);
    expect(transport.peticiones).toHaveLength(0);
    (prueba.fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    await prueba.estable();
    prueba.cambios();
    expect(prueba.component['visibles']()).toHaveLength(1);
    expect(prueba.store.data().accounts).toHaveLength(0);
    expect(prueba.component['puedeEditar'](prueba.component['visibles']()[0])).toBe(false);
    expect(transport.peticiones.map((p) => p.path)).toEqual(['/api/v1/accounts']);
  });

  it('reactiva una cuenta existente sin crear saldo inicial y conserva sus datos', async () => {
    const transport = new TransportFalso()
      .responder('GET /api/v1/accounts', { body: [cuenta] })
      .responder('PUT /api/v1/accounts/i1', { body: { ...cuenta, isActive: true } });
    const prueba = await montar([P.cuentas.ver, P.cuentas.editar], transport);
    await prueba.component['abrir']();
    await prueba.component['reactivar'](prueba.component['visibles']()[0]);
    expect(transport.peticiones.filter((p) => p.method === 'PUT').map((p) => p.body)).toEqual([
      { name: cuenta.name, institution: 'Banco', lastFour: null, isDefault: false, isActive: true, issuerEntity: null },
    ]);
    expect(transport.peticiones.some((p) => p.method === 'POST')).toBe(false);
    expect(prueba.store.data().accounts).toMatchObject([{ id: 'i1', openingBalance: 0 }]);
    expect(prueba.component['visibles']()).toHaveLength(0);
    expect(prueba.refrescar).toHaveBeenCalledOnce();
  });

  it('conserva tasa, ciclo, bimoneda y digitos al reactivar una tarjeta', async () => {
    const transport = new TransportFalso()
      .responder('GET /api/v1/cards', { body: [tarjeta] })
      .responder('PUT /api/v1/cards/t1', { body: { ...tarjeta, isActive: true } });
    const prueba = await montar([P.cuentas.tarjetas.listar, P.cuentas.tarjetas.editar], transport);
    await prueba.component['abrir']();
    await prueba.component['reactivar'](prueba.component['visibles']()[0]);
    expect(transport.peticiones.filter((p) => p.method === 'PUT').map((p) => p.body)).toEqual([
      {
        name: tarjeta.name,
        creditLimit: tarjeta.creditLimit,
        cycle: tarjeta.cycle,
        terms: tarjeta.terms,
        issuer: 'Banco',
        lastFour: '0000',
        isActive: true,
        issuerEntity: null,
      },
    ]);
    expect(prueba.store.data().accounts[0]).toMatchObject({ id: 't1', lastFour: '0000', dualCurrency: true });
  });

  it('si el servidor rechaza el PUT se conserva inactiva y no se modifica el catalogo', async () => {
    const transport = new TransportFalso()
      .responder('GET /api/v1/accounts', { body: [cuenta] })
      .responder('PUT /api/v1/accounts/i1', { error: { status: 403 } });
    const prueba = await montar([P.cuentas.ver, P.cuentas.editar], transport);
    await prueba.component['abrir']();
    await prueba.component['reactivar'](prueba.component['visibles']()[0]);
    expect(prueba.store.data().accounts).toHaveLength(0);
    expect(prueba.component['visibles']()).toHaveLength(1);
    expect(prueba.component['error']()).toBeTruthy();
    expect(prueba.refrescar).not.toHaveBeenCalled();
  });

  it('un cambio de organizacion invalida la accion aunque el panel tuviera datos', async () => {
    const transport = new TransportFalso().responder('GET /api/v1/accounts', { body: [cuenta] });
    const prueba = await montar([P.cuentas.ver, P.cuentas.editar], transport);
    await prueba.component['abrir']();
    const item = prueba.component['visibles']()[0];
    prueba.store.organization.set({ id: 'otra', name: 'Otra' });
    await prueba.component['reactivar'](item);
    expect(transport.peticiones.filter((p) => p.method === 'PUT')).toHaveLength(0);
    expect(prueba.store.data().accounts).toHaveLength(0);
  });
});
