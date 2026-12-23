import type { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { P } from '@core/modelo/permissions';
import type { Account, Movement, Person } from '@core/state';
import { MovementKind } from '@core/utils/movement-kinds';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { InspectorComponent } from './inspector';

const tarjeta: Account = { id: 'visa', name: 'Visa', currency: 'COP', type: 'credit', openingBalance: 0 };
const ahorro: Account = { id: 'ahorro', name: 'Ahorros', currency: 'COP', type: 'savings', openingBalance: 0 };
const personas: Person[] = [
  { id: 'ana1', name: 'Ana', owed: 0, owing: 0 },
  { id: 'ana2', name: 'Ana', owed: 0, owing: 0 },
];
const compra: Movement = {
  id: 'mov',
  date: '2026-12-10',
  description: 'Mercado',
  accountId: tarjeta.id,
  category: 'Mercado',
  kind: 'expense',
  amount: -100_000,
  status: 'confirmed',
  tipoApi: MovementKind.cardPurchase,
  person: 'Ana',
  personaId: 'ana2',
};
const boton = () => document.body.querySelector<HTMLButtonElement>('[data-tour="detalle-compartir"]');
const aviso = (role: string) =>
  [...document.body.querySelectorAll('[role="' + role + '"]')].map((e) => e.textContent).join(' ');
async function montar(movimiento: Movement, transport: TransportFalso, listar = false) {
  const permisos = [
    P.cuentas.ver,
    P.movimientos.ver,
    P.personas.compras.crear,
    ...(listar ? [P.personas.compras.listar] : []),
  ];
  const montado = pruebaRender(InspectorComponent, {
    session: sesionDe().conCapacidad(...permisos),
    data: datosDe({ accounts: [tarjeta, ahorro], movements: [movimiento], people: personas }),
    providers: [provideRouter([{ path: '**', children: [] }]) as unknown as Provider],
    transport,
  });
  montado.store.inspect('movement', movimiento.id);
  montado.cambios();
  await montado.estable();
  montado.cambios();
  return montado;
}
describe('registrar compra compartida desde detalle de movimiento', () => {
  it.each([
    { ...compra, tipoApi: MovementKind.loanDisbursement },
    { ...compra, tipoApi: MovementKind.expense, accountId: ahorro.id },
    { ...compra, anulado: true },
  ])('no ofrece repartir un movimiento inelegible', async (movimiento) => {
    await montar(movimiento, new TransportFalso());
    expect(boton()).toBeNull();
  });
  it('un rechazo 400 deja un aviso persistente en el detalle y preserva la compra', async () => {
    const transport = new TransportFalso().responder('POST /api/v1/shared-purchases', {
      error: { status: 400, title: 'Bad Request', errors: { request: ['La compra ya fue repartida.'] } },
    });
    const montado = await montar(compra, transport);
    expect(boton()).not.toBeNull();
    boton()!.click();
    await montado.estable();
    montado.cambios();
    expect(aviso('alert')).toContain('La compra ya fue repartida.');
    expect(montado.store.inspector()?.id).toBe(compra.id);
  });
  it('no reenvía un reparto que ya existe, cuando tiene permiso de consulta', async () => {
    const transport = new TransportFalso().responder('GET /api/v1/shared-purchases', {
      body: [{ purchaseMovement: compra.id }],
    });
    const montado = await montar(compra, transport, true);
    boton()!.click();
    await montado.estable();
    montado.cambios();
    expect(aviso('status')).toContain('ya tiene un reparto registrado');
    expect(boton()).toBeNull();
    expect(
      transport.peticiones.filter((p) => p.method === 'POST' && p.path === '/api/v1/shared-purchases'),
    ).toHaveLength(0);
  });
  it('registra un reparto nuevo por ID de la persona aunque haya nombres iguales y descarta el segundo clic', async () => {
    const transport = new TransportFalso().responder('POST /api/v1/shared-purchases', { body: {}, latenciaMs: 20 });
    const montado = await montar(compra, transport);
    boton()!.click();
    boton()!.click();
    await montado.estable();
    montado.cambios();
    const peticiones = transport.peticiones.filter((p) => p.method === 'POST' && p.path === '/api/v1/shared-purchases');
    expect(peticiones).toHaveLength(1);
    expect(peticiones[0].body).toMatchObject({
      purchaseMovement: compra.id,
      shares: [{ counterparty: 'ana2', basis: 1 }],
    });
    await vi.waitFor(() => {
      montado.cambios();
      expect(aviso('status')).toContain('Compra compartida registrada');
    });
    expect(boton()).toBeNull();
  });
});
