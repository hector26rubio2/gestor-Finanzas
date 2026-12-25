import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_TRANSPORT, type ApiRequest } from '@core/http/api-http-client';
import { OrganizacionDeLaSesion } from '@core/http/organizacion-de-la-sesion';
import { I18nService } from '@core/i18n/i18n.service';
import { AppStore } from '@core/state/store';
import { TransportFalso } from '../../testing/transport-falso';
import { ColaDeEnvios, claveDe } from './cola-de-envios';
import { type EnvioPendiente, RepositorioDeEnvios } from './repositorio-de-envios';

class RepositorioEnMemoria {
  readonly filas = new Map<string, EnvioPendiente>();
  guardar(envio: EnvioPendiente): Promise<void> {
    this.filas.set(envio.id, envio);
    return Promise.resolve();
  }
  listar(): Promise<readonly EnvioPendiente[]> {
    return Promise.resolve([...this.filas.values()].sort((a, b) => a.creado - b.creado));
  }
  borrar(id: string): Promise<void> {
    this.filas.delete(id);
    return Promise.resolve();
  }
}

const gasto = (clave: string): ApiRequest => ({
  method: 'POST',
  path: '/api/v1/movements',
  body: { idempotencyKey: clave, description: clave },
});

describe('ColaDeEnvios', () => {
  let transport: TransportFalso;
  let repositorio: RepositorioEnMemoria;
  let cola: ColaDeEnvios;
  const user = signal<{ id: string } | null>({ id: 'u1' });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    transport = new TransportFalso();
    repositorio = new RepositorioEnMemoria();
    user.set({ id: 'u1' });
    TestBed.configureTestingModule({
      providers: [
        { provide: API_TRANSPORT, useValue: transport },
        { provide: RepositorioDeEnvios, useValue: repositorio },
        { provide: I18nService, useValue: { t: (clave: string) => clave } },
        {
          provide: AppStore,
          useValue: { user, organization: signal({ id: 'o1' }), remoteState: signal('ready'), toast: { set: vi.fn() } },
        },
      ],
    });
    TestBed.inject(OrganizacionDeLaSesion).actual = 'o1';
    cola = TestBed.inject(ColaDeEnvios);
  });
  afterEach(() => vi.useRealTimers());

  const guardar = async (...claves: string[]) => {
    for (const clave of claves) {
      vi.advanceTimersByTime(1);
      await cola.guardar(gasto(clave));
    }
  };

  it('solo admite operaciones repetibles sin duplicar', () => {
    expect(cola.admite(gasto('a'))).toBe(true);
    expect(cola.admite({ ...gasto('a'), body: {} })).toBe(false);
    expect(cola.admite({ ...gasto('a'), method: 'PUT' })).toBe(false);
    expect(cola.admite({ ...gasto('a'), path: '/api/v1/accounts' })).toBe(false);
    expect(cola.admite({ ...gasto('a'), path: '/api/v1/sync/movements' })).toBe(false);
    expect(claveDe({ movement: { idempotencyKey: 'interna' } })).toBe('interna');
  });

  it('envía en orden al punto de sincronización y vacía lo guardado', async () => {
    transport.responder('POST /api/v1/sync/movements', { body: { id: 'm' } });
    await guardar('a', 'b');
    await cola.enviar();
    expect(transport.peticiones.map((p) => claveDe(p.body))).toEqual(['a', 'b']);
    expect(repositorio.filas.size).toBe(0);
    expect(cola.confirmados()).toBe(2);
  });

  it('sin red conserva todo y vuelve a intentarlo solo', async () => {
    let hayRed = false;
    transport.responder('POST /api/v1/sync/movements', () => (hayRed ? { body: {} } : { error: { status: 0 } }));
    await guardar('a', 'b');
    await cola.enviar();
    expect(transport.peticiones).toHaveLength(1);
    expect(cola.envios()).toHaveLength(2);
    hayRed = true;
    await vi.advanceTimersByTimeAsync(300_000);
    expect(repositorio.filas.size).toBe(0);
  });

  it('un rechazo queda para revisar con su motivo y no frena a los demás', async () => {
    transport.responder('POST /api/v1/sync/movements', ({ body }) =>
      claveDe(body) === 'a' ? { error: { status: 400, detail: 'Fecha inválida' } } : { body: {} },
    );
    await guardar('a', 'b');
    await cola.enviar();
    expect(cola.envios()).toEqual([expect.objectContaining({ id: 'a', rechazo: 'Fecha inválida' })]);
    await cola.enviar();
    expect(transport.peticiones).toHaveLength(2);
    await cola.descartar(cola.envios()[0]);
    expect(repositorio.filas.size).toBe(0);
  });

  it('una sesión vencida no convierte lo guardado en rechazado', async () => {
    transport.responder('POST /api/v1/sync/movements', { error: { status: 401 } });
    await guardar('a');
    await cola.enviar();
    expect(cola.envios()[0].rechazo).toBeUndefined();
  });

  it('nunca muestra ni envía lo de otra persona', async () => {
    await guardar('a');
    user.set({ id: 'u2' });
    await cola.enviar();
    expect(cola.envios()).toEqual([]);
    expect(transport.peticiones).toEqual([]);
    expect(repositorio.filas.size).toBe(1);
  });
});
