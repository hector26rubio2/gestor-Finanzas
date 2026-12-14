import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { AppStore } from '@core/state/store';
import { TransportFalso } from '@testing/transport-falso';
import { CambioDeOrganizacion } from './cambio-de-organizacion.service';
import { GuardadosPendientes } from './guardados-pendientes';
import { IR_AL_INICIO } from './ir-al-inicio';
import { RemoteBootstrap } from './remote-bootstrap';
import { RUNTIME_CONFIG } from '../arranque/runtime';

const RUTA = 'PUT /api/v1/session/organization';

describe('cambiar de organizacion', () => {
  let irAlInicio: ReturnType<typeof vi.fn<() => void>>;
  let sondear: ReturnType<typeof vi.fn<() => Promise<void>>>;

  function montar(transport: TransportFalso) {
    window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'https://api.example.test' };
    irAlInicio = vi.fn<() => void>();
    sondear = vi.fn(() => Promise.resolve());
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test' } },
        { provide: API_TRANSPORT, useValue: transport },
        { provide: IR_AL_INICIO, useValue: irAlInicio },
        { provide: RemoteBootstrap, useValue: { pollSession: sondear } },
      ],
    });
    const store = TestBed.inject(AppStore);
    store.organization.set({ id: 'o1', name: 'Casa' });
    return { cambio: TestBed.inject(CambioDeOrganizacion), store };
  }

  beforeEach(() => localStorage.clear());

  it('pide el cambio y recarga la app desde el inicio', async () => {
    const transport = new TransportFalso().responder(RUTA, { body: {} });
    const { cambio } = montar(transport);

    await cambio.cambiar('o2');

    expect(transport.peticiones).toHaveLength(1);
    expect(transport.peticiones[0].body).toEqual({ organizationId: 'o2' });
    expect(irAlInicio).toHaveBeenCalledOnce();
    expect(cambio.cambiando()).toBe(true);
  });

  it('elegir la organizacion activa no hace nada', async () => {
    const transport = new TransportFalso();
    const { cambio } = montar(transport);

    await cambio.cambiar('o1');

    expect(transport.peticiones).toHaveLength(0);
    expect(irAlInicio).not.toHaveBeenCalled();
  });

  it('un segundo clic mientras cambia no repite la peticion', async () => {
    const transport = new TransportFalso().responder(RUTA, { body: {}, latenciaMs: 5 });
    const { cambio } = montar(transport);

    await Promise.all([cambio.cambiar('o2'), cambio.cambiar('o3')]);

    expect(transport.peticiones).toHaveLength(1);
  });

  it('si falla avisa, conserva la organizacion y revisa la sesion', async () => {
    const transport = new TransportFalso().responder(RUTA, {
      error: { status: 403, code: 'organization.not_accessible' },
    });
    const { cambio, store } = montar(transport);

    await cambio.cambiar('o2');

    expect(store.toast.texto()).toBe('No se pudo cambiar de organización. Sigues en la actual.');
    expect(store.organization()).toEqual({ id: 'o1', name: 'Casa' });
    expect(irAlInicio).not.toHaveBeenCalled();
    expect(sondear).toHaveBeenCalledOnce();
    expect(cambio.cambiando()).toBe(false);
  });

  it('termina los guardados pendientes antes de cambiar', async () => {
    const transport = new TransportFalso().responder(RUTA, { body: {} });
    const { cambio } = montar(transport);
    const peticionesAlGuardar: number[] = [];
    TestBed.inject(GuardadosPendientes).registrar(async () => {
      await Promise.resolve();
      peticionesAlGuardar.push(transport.peticiones.length);
    });

    await cambio.cambiar('o2');

    expect(peticionesAlGuardar).toEqual([0]);
    expect(transport.peticiones).toHaveLength(1);
  });

  it('las demas pestañas se recargan cuando una cambia de organizacion', async () => {
    const { cambio } = montar(new TransportFalso().responder(RUTA, { body: {} }));
    await cambio.cambiar('o2');
    const avisado = localStorage.getItem('finanzas.organizacion');
    irAlInicio.mockClear();

    window.dispatchEvent(new StorageEvent('storage', { key: 'finanzas.organizacion', newValue: 'o3' }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'otra', newValue: 'x' }));

    expect(avisado).toMatch(/^o2:\d+$/);
    expect(irAlInicio).toHaveBeenCalledOnce();
  });
});
