import { describe, expect, it } from 'vitest';
import type { ApiBootstrap } from '@core/api';
import { P } from '@core/modelo/permissions';
import { copiaDesdeConfirmacion } from './consulta-offline-snapshot';

const ahora = Date.parse('2026-12-23T13:00:00Z');
const dinero = (amount: string) => ({ amount, currency: 'COP' });
function arranque(): ApiBootstrap {
  return {
    session: {
      user: { id: 'u', displayName: 'Persona privada', email: 'no-guardar@example.test', isActive: true },
      organization: { id: 'o', name: 'Ficticia', slug: 'o', baseCurrency: 'COP', isActive: true, createdAt: '' },
      organizations: [],
      expiresAt: '2026-12-24T00:00:00Z',
      sessionInstance: 'no-persistir-instancia',
      capabilities: [],
      permissions: [P.cuentas.ver, P.cuentas.tarjetas.listar],
    },
    featureFlags: [{ key: 'accounts', isEnabled: true, audienceJson: null, updatedAt: '' }],
    currencies: null,
    movementKinds: null,
    people: null,
    categories: null,
    preferences: null,
    notifications: null,
    accounts: [
      {
        id: 'a',
        name: 'Ahorro',
        kind: 3,
        currency: 'COP',
        isActive: true,
        createdAt: '',
        institution: null,
        lastFour: '1234',
        isDefault: false,
      },
    ],
    cards: [
      {
        id: 't',
        name: 'Tarjeta',
        currency: 'COP',
        creditLimit: dinero('900000'),
        cycle: { statementDay: 10, paymentDueDay: 23 },
        issuer: null,
        lastFour: '5678',
        isActive: true,
        createdAt: '',
      },
    ],
    balances: {
      asOf: '2026-12-23',
      accounts: [{ account: { id: 'a', name: 'Ahorro' }, balance: dinero('123'), asOf: '2026-12-23' }],
      cards: [{ cardId: 't', debt: dinero('12') }],
    },
    omitted: [],
  };
}
describe('copia offline mínima', () => {
  it('usa solo los saldos confirmados y limita vigencia sin guardar sesión ni dígitos', async () => {
    const copia = await copiaDesdeConfirmacion(arranque(), ahora);
    expect(copia?.copia).toEqual({
      organizacion: 'Ficticia',
      monedaBase: 'COP',
      fechaDeSaldos: '2026-12-23',
      saldos: [
        { nombre: 'Ahorro', tipo: 'cuenta', importe: '123', moneda: 'COP' },
        { nombre: 'Tarjeta', tipo: 'tarjeta', importe: '12', moneda: 'COP' },
      ],
    });
    expect(copia?.expiraEn).toBe(ahora + 8 * 3_600_000);
    expect(copia?.alcance).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(copia)).not.toContain('no-persistir-instancia');
    expect(JSON.stringify(copia)).not.toContain('no-guardar@example.test');
  });
  it('deniega sin sesión individual, acceso a cuentas o permiso activo y respeta vencimiento', async () => {
    const boot = arranque();
    expect(
      await copiaDesdeConfirmacion({ ...boot, session: { ...boot.session, sessionInstance: null } }, ahora),
    ).toBeNull();
    expect(await copiaDesdeConfirmacion({ ...boot, session: { ...boot.session, permissions: [] } }, ahora)).toBeNull();
    expect(await copiaDesdeConfirmacion({ ...boot, featureFlags: [] }, ahora)).toBeNull();
    expect(await copiaDesdeConfirmacion({ ...boot, balances: null }, ahora)).toBeNull();
    expect(
      await copiaDesdeConfirmacion(
        { ...boot, session: { ...boot.session, expiresAt: new Date(ahora).toISOString() } },
        ahora,
      ),
    ).toBeNull();
  });
  it('no incluye tarjetas sin permiso y cambia la huella al cambiar rol, instancia u organización', async () => {
    const boot = arranque();
    const base = await copiaDesdeConfirmacion(boot, ahora);
    const rol = await copiaDesdeConfirmacion(
      { ...boot, session: { ...boot.session, permissions: [P.cuentas.ver] } },
      ahora,
    );
    const otra = await copiaDesdeConfirmacion(
      { ...boot, session: { ...boot.session, organization: { ...boot.session.organization, id: 'otra' } } },
      ahora,
    );
    const sesion = await copiaDesdeConfirmacion(
      { ...boot, session: { ...boot.session, sessionInstance: 'nueva' } },
      ahora,
    );
    expect(rol?.copia.saldos).toHaveLength(1);
    expect(new Set([base?.alcance, rol?.alcance, otra?.alcance, sesion?.alcance]).size).toBe(4);
  });
});
