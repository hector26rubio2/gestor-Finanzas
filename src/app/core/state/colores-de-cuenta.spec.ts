import { Component, inject } from '@angular/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { P } from '@core/modelo/permissions';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { AccountsCommands } from './accounts-commands';
import { alcanceDeColor, recuperarColor } from './colores-de-cuenta';

@Component({ selector: 'prueba-color-de-cuenta', template: '' })
class ComponenteVacio {
  readonly comandos = inject(AccountsCommands);
}

const cuenta = {
  id: 'cuenta-color',
  name: 'Ahorros',
  kind: 3,
  currency: 'COP',
  institution: null,
  lastFour: null,
  isDefault: false,
  isActive: true,
  createdAt: '',
};
const tarjeta = {
  id: 'tarjeta-color',
  name: 'Crédito',
  currency: 'COP',
  creditLimit: { amount: '1000', currency: 'COP' },
  cycle: { statementDay: 10, paymentDueDay: 15 },
  terms: { purchaseApr: { rate: '0' } },
  issuer: null,
  lastFour: null,
  isActive: true,
  createdAt: '',
};

describe('preferencia de color de cuentas y tarjetas', () => {
  beforeEach(() => localStorage.clear());

  it('persiste el color del ID confirmado al crear ahorro y tarjeta sin enviar el color al servidor', async () => {
    const transport = new TransportFalso()
      .responder('POST /api/v1/accounts', { body: cuenta })
      .responder('POST /api/v1/cards', { body: tarjeta });
    const { component, store, cambios } = pruebaRender(ComponenteVacio, {
      transport,
      session: sesionDe().conCapacidad(P.cuentas.ver),
    });
    store.organization.set({ id: 'organizacion-de-color', name: 'Prueba' });
    cambios();
    const alcance = alcanceDeColor(store.user()?.id, store.organization()?.id);

    const ahorro = await component.comandos.createAccount(
      'Ahorros',
      'savings',
      0,
      'COP',
      undefined,
      undefined,
      undefined,
      undefined,
      '#1d4ed8',
    );
    const credito = await component.comandos.createAccount(
      'Crédito',
      'credit',
      0,
      'COP',
      undefined,
      { limit: 1000, cutDay: 10, dueDay: 15 },
      undefined,
      undefined,
      '#6d28d9',
    );

    expect(store.account(cuenta.id)?.color).toBe('#1d4ed8');
    expect(store.account(tarjeta.id)?.color).toBe('#6d28d9');
    expect(recuperarColor(alcance, { ...ahorro, color: undefined }).color).toBe('#1d4ed8');
    expect(recuperarColor(alcance, { ...credito, color: undefined }).color).toBe('#6d28d9');
    expect(transport.peticiones.map((peticion) => peticion.body)).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ color: expect.anything() })]),
    );
  });
});
