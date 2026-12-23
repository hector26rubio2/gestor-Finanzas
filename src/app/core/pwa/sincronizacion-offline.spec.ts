import type { ApiBootstrap } from '@core/api/bootstrap.api';
import type { ApiMovement, CreateMovementBody } from '@core/api/ledger.api';
import { ApiRequestError } from '@core/http/api-http-client';
import { P } from '@core/modelo/permissions';
import { describe, expect, it, vi } from 'vitest';
import {
  crearBorradorOffline,
  validarBorradorOffline,
  type BorradorOffline,
  type CatalogoBorradoresOffline,
} from './borrador-offline';
import {
  type AlmacenBorradoresOffline,
  type AlcanceBorradoresOffline,
  type ConfirmacionSync,
  type PuertoSyncOffline,
  confirmarSincronizacionDesdeBootstrap,
  guardarNuevoBorrador,
  sincronizarBorrador,
} from './sincronizacion-offline';

const CUENTA = '12345678-1234-4234-9234-123456789abc';
const UUID = 'aaaaaaaa-aaaa-4aaa-9aaa-aaaaaaaaaaaa';
const MOVIMIENTO = 'bbbbbbbb-bbbb-4bbb-9bbb-bbbbbbbbbbbb';
const ORG = 'cccccccc-cccc-4ccc-9ccc-cccccccccccc';
const USER = 'dddddddd-dddd-4ddd-9ddd-dddddddddddd';
const SESION = 'eeeeeeeeeeee4eee9eeeeeeeeeeeeeee';
const AHORA = Date.parse('2026-12-23T13:00:00Z');
const fecha = '2026-12-23';
const catalogo: CatalogoBorradoresOffline = {
  monedaBase: 'COP',
  decimales: 0,
  cuentas: [{ id: CUENTA, nombre: 'Ahorros QA' }],
};
const contexto: AlcanceBorradoresOffline = { alcance: 'scope-qa', expiraEn: AHORA + 60_000, catalogo };
const confirmacion: ConfirmacionSync = {
  ...contexto,
  confirmadaEn: AHORA,
  organizationId: ORG,
  sessionInstance: SESION,
  userId: USER,
};
const intencion = { tipo: 'gasto' as const, cuentaId: CUENTA, importe: '12000', fecha, descripcion: 'Mercado QA' };

class AlmacenFalso implements AlmacenBorradoresOffline {
  private alcance: AlcanceBorradoresOffline | null = contexto;
  readonly datos = new Map<string, BorradorOffline>();
  invalidaciones = 0;
  contexto() {
    return this.alcance;
  }
  async vigente(alcance: string) {
    return this.alcance?.alcance === alcance;
  }
  async leer(id: string) {
    return this.alcance ? (this.datos.get(id) ?? null) : null;
  }
  async listar() {
    return this.alcance ? [...this.datos.values()] : [];
  }
  async guardarNuevo(b: BorradorOffline) {
    if (!this.alcance || this.datos.has(b.id)) throw Error('scope/CAS');
    this.datos.set(b.id, b);
  }
  async compararYActualizar(a: BorradorOffline, s: BorradorOffline) {
    if (!this.alcance || this.datos.get(a.id) !== a || JSON.stringify(a.cuerpo) !== JSON.stringify(s.cuerpo))
      return false;
    this.datos.set(s.id, s);
    return true;
  }
  invalidar() {
    this.invalidaciones++;
    this.alcance = null;
  }
}
function remoto(cuerpo: CreateMovementBody): ApiMovement {
  return {
    id: MOVIMIENTO,
    date: cuerpo.date,
    kind: cuerpo.kind,
    effect: cuerpo.effect,
    flow: cuerpo.flow,
    amount: { original: cuerpo.amount, base: cuerpo.amount, rate: '1', rateAsOf: cuerpo.date },
    links: { account: cuerpo.links.account! },
    linkNames: {},
    origin: 0,
    description: cuerpo.description!,
    createdAt: new Date(AHORA).toISOString(),
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
  };
}
function preparar() {
  const almacen = new AlmacenFalso();
  const borrador = crearBorradorOffline(intencion, catalogo, fecha, UUID);
  almacen.datos.set(borrador.id, borrador);
  const enviar = vi.fn(async (cuerpo: CreateMovementBody) => remoto(cuerpo));
  const confirmar = vi.fn(async () => confirmacion);
  const puerto: PuertoSyncOffline = {
    enLinea: () => true,
    ahora: () => AHORA,
    hoy: () => fecha,
    enviar,
    confirmar,
    exclusivo: async (_id, trabajo) => trabajo(),
  };
  return { almacen, borrador, puerto, enviar, confirmar };
}

describe('borrador restringido offline', () => {
  it('rechaza magnitudes que no caben en numeric(28,8) antes de guardar el borrador', () => {
    expect(() =>
      crearBorradorOffline({ ...intencion, importe: '100000000000000000000' }, catalogo, fecha, UUID),
    ).toThrow();
    expect(
      crearBorradorOffline({ ...intencion, importe: '99999999999999999999' }, catalogo, fecha, UUID).cuerpo.amount
        .amount,
    ).toBe('99999999999999999999');
  });

  it('genera un cuerpo estable, neutral a saldos confirmados y sin datos de autenticación', () => {
    const b = crearBorradorOffline(intencion, catalogo, fecha, UUID);
    expect(validarBorradorOffline(b)).toBe(true);
    expect(b.cuerpo).toEqual({
      date: fecha,
      kind: 2,
      effect: 2,
      flow: 2,
      amount: { amount: '12000', currency: 'COP' },
      links: { account: CUENTA },
      description: intencion.descripcion,
      idempotencyKey: 'offline-v1:' + UUID,
    });
    expect(b.estado).toBe('pendiente');
    expect(JSON.stringify(b)).not.toContain(SESION);
    expect(JSON.stringify(b)).not.toContain(USER);
  });
  it.each([
    { importe: '0' },
    { importe: '-1' },
    { importe: '10.25' },
    { importe: '1e4' },
    { fecha: '2026-12-24' },
    { fecha: '2026-02-30' },
    { cuentaId: ORG },
    { descripcion: ' ' },
  ])('rechaza datos no autorizados %o', (cambio) => {
    expect(() => crearBorradorOffline({ ...intencion, ...cambio }, catalogo, fecha, UUID)).toThrow();
  });
  it('rechaza links o tasas agregados al cuerpo ya cifrado', () => {
    const b = crearBorradorOffline(intencion, catalogo, fecha, UUID);
    expect(validarBorradorOffline({ ...b, cuerpo: { ...b.cuerpo, links: { account: CUENTA, card: ORG } } })).toBe(
      false,
    );
    expect(validarBorradorOffline({ ...b, cuerpo: { ...b.cuerpo, rate: '1' } })).toBe(false);
  });
  it('guarda únicamente en el repositorio autorizado y vuelve a comprobar su alcance', async () => {
    const almacen = new AlmacenFalso();
    const b = await guardarNuevoBorrador(almacen, intencion, fecha, AHORA);
    expect(almacen.datos.get(b.id)).toEqual(b);
    expect(b.id).toMatch(/^offline-v1:/);
    almacen.invalidar();
    await expect(guardarNuevoBorrador(almacen, intencion, fecha, AHORA)).rejects.toThrow();
  });
});

describe('cola offline reintento explícito', () => {
  it('respuesta perdida: dos tentativas con el mismo cuerpo e ID crean una sola entrada remota', async () => {
    const { almacen, borrador, puerto, enviar } = preparar();
    const asientos = new Map<string, ApiMovement>();
    enviar.mockImplementation(async (c) => {
      const existente = asientos.get(c.idempotencyKey);
      if (existente) return existente;
      asientos.set(c.idempotencyKey, remoto(c));
      throw new ApiRequestError(0, { code: 'transport.timeout' });
    });
    expect(await sincronizarBorrador(borrador.id, almacen, puerto)).toBe('pendiente');
    expect(await almacen.leer(borrador.id)).toEqual(borrador);
    expect(await sincronizarBorrador(borrador.id, almacen, puerto)).toBe('confirmado');
    expect(enviar).toHaveBeenCalledTimes(2);
    expect(enviar.mock.calls[0][0]).toEqual(enviar.mock.calls[1][0]);
    expect(asientos.size).toBe(1);
    expect(await almacen.leer(borrador.id)).toMatchObject({ estado: 'confirmado', movimientoId: MOVIMIENTO });
    expect(await sincronizarBorrador(borrador.id, almacen, puerto)).toBe('confirmado');
    expect(enviar).toHaveBeenCalledTimes(2);
  });
  it('no envía dos POST simultáneos desde pestañas con la exclusión compartida', async () => {
    const { almacen, borrador, puerto, enviar } = preparar();
    let ocupado = false;
    puerto.exclusivo = async (_id, trabajo) => {
      if (ocupado) return 'ocupado';
      ocupado = true;
      try {
        return await trabajo();
      } finally {
        ocupado = false;
      }
    };
    let soltar!: (m: ApiMovement) => void;
    enviar.mockImplementation(
      () =>
        new Promise((resolve) => {
          soltar = resolve;
        }),
    );
    const p = sincronizarBorrador(borrador.id, almacen, puerto);
    await vi.waitFor(() => expect(enviar).toHaveBeenCalledOnce());
    expect(await sincronizarBorrador(borrador.id, almacen, puerto)).toBe('ocupado');
    soltar(remoto(borrador.cuerpo));
    expect(await p).toBe('confirmado');
    expect(enviar).toHaveBeenCalledOnce();
  });
  it('sin red conserva pendiente sin consultar ni escribir', async () => {
    const { almacen, borrador, puerto, confirmar, enviar } = preparar();
    puerto.enLinea = () => false;
    expect(await sincronizarBorrador(borrador.id, almacen, puerto)).toBe('pendiente');
    expect(confirmar).not.toHaveBeenCalled();
    expect(enviar).not.toHaveBeenCalled();
  });
  it('si fresh bootstrap cambia alcance/organización/instancia no envía el cuerpo y descarta la bóveda', async () => {
    const { almacen, borrador, puerto, confirmar, enviar } = preparar();
    confirmar.mockResolvedValue({ ...confirmacion, alcance: 'otro-usuario-o-sesion' });
    expect(await sincronizarBorrador(borrador.id, almacen, puerto)).toBe('bloqueado');
    expect(enviar).not.toHaveBeenCalled();
    expect(almacen.invalidaciones).toBe(1);
  });
  it('cuenta desactivada devuelve rechazado sin POST', async () => {
    const { almacen, borrador, puerto, confirmar, enviar } = preparar();
    confirmar.mockResolvedValue({ ...confirmacion, catalogo: { ...catalogo, cuentas: [] } });
    expect(await sincronizarBorrador(borrador.id, almacen, puerto)).toBe('rechazado');
    expect(await almacen.leer(borrador.id)).toMatchObject({ estado: 'rechazado', motivo: 'cuenta' });
    expect(enviar).not.toHaveBeenCalled();
  });
  it.each([401, 403, 409])('rechazo de sesión/permiso %i invalida la cola y no reintenta', async (status) => {
    const { almacen, borrador, puerto, enviar } = preparar();
    enviar.mockRejectedValueOnce(new ApiRequestError(status, { code: 'authentication.session_changed' }));
    expect(await sincronizarBorrador(borrador.id, almacen, puerto)).toBe('bloqueado');
    expect(almacen.invalidaciones).toBe(1);
    expect(enviar).toHaveBeenCalledOnce();
  });
  it('conflicto de contenido nunca genera otro ID', async () => {
    const { almacen, borrador, puerto, enviar } = preparar();
    enviar.mockRejectedValueOnce(new ApiRequestError(409, { code: 'movement.sync.conflict' }));
    expect(await sincronizarBorrador(borrador.id, almacen, puerto)).toBe('rechazado');
    expect(await almacen.leer(borrador.id)).toMatchObject({
      id: borrador.id,
      estado: 'rechazado',
      motivo: 'conflicto',
    });
    expect(enviar).toHaveBeenCalledOnce();
  });
  it('una respuesta sin correspondencia no se anuncia como confirmada', async () => {
    const { almacen, borrador, puerto, enviar } = preparar();
    enviar.mockResolvedValueOnce({ ...remoto(borrador.cuerpo), date: '2026-12-22' });
    expect(await sincronizarBorrador(borrador.id, almacen, puerto)).toBe('pendiente');
    expect(await almacen.leer(borrador.id)).toEqual(borrador);
  });
  it('un logout mientras llega la respuesta no vuelve a escribir la bóveda', async () => {
    const { almacen, borrador, puerto, enviar } = preparar();
    enviar.mockImplementationOnce(async (c) => {
      almacen.invalidar();
      return remoto(c);
    });
    expect(await sincronizarBorrador(borrador.id, almacen, puerto)).toBe('bloqueado');
    expect(await almacen.leer(borrador.id)).toBeNull();
    expect(almacen.datos.get(borrador.id)).toEqual(borrador);
  });
});

describe('confirmación real de alcance desde bootstrap', () => {
  const boot = {
    session: {
      user: { id: USER, isActive: true },
      organization: { id: ORG, isActive: true, name: 'QA', baseCurrency: 'COP' },
      permissions: [P.cuentas.ver, P.movimientos.crear],
      sessionInstance: SESION,
      expiresAt: new Date(AHORA + 60_000).toISOString(),
    },
    featureFlags: ['accounts', 'movements', 'offline.sync'].map((key) => ({ key, isEnabled: true })),
    accounts: [
      { id: CUENTA, name: 'Ahorros QA', isActive: true, currency: 'COP' },
      { id: ORG, name: 'USD', isActive: true, currency: 'USD' },
      { id: USER, name: 'inactiva', isActive: false, currency: 'COP' },
    ],
    currencies: [{ code: 'COP', minorUnits: 0, isBase: true }],
    balances: { asOf: fecha, accounts: [] },
  } as unknown as ApiBootstrap;
  it('solo cuentas activas de moneda base y flag explícito', async () => {
    const confirmado = await confirmarSincronizacionDesdeBootstrap(boot, AHORA);
    expect(confirmado?.catalogo).toEqual(catalogo);
    const flags = boot.featureFlags!.map((f) => (f.key === 'offline.sync' ? { ...f, isEnabled: false } : f));
    expect(await confirmarSincronizacionDesdeBootstrap({ ...boot, featureFlags: flags }, AHORA)).toBeNull();
    expect(
      await confirmarSincronizacionDesdeBootstrap(
        { ...boot, session: { ...boot.session, permissions: [P.cuentas.ver] } },
        AHORA,
      ),
    ).toBeNull();
  });
  it('la instancia de sesión participa en el alcance, pero no está contenida en su hash', async () => {
    const a = await confirmarSincronizacionDesdeBootstrap(boot, AHORA);
    const b = await confirmarSincronizacionDesdeBootstrap(
      { ...boot, session: { ...boot.session, sessionInstance: 'aaaaaaaaaaaa4aaa9aaaaaaaaaaaaaaa' } },
      AHORA,
    );
    expect(a?.alcance).toHaveLength(64);
    expect(a?.alcance).not.toBe(b?.alcance);
    expect(a?.alcance).not.toContain(SESION);
  });
});
