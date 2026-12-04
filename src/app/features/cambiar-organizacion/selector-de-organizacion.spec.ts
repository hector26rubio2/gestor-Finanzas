import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IR_AL_INICIO } from '@core/session/ir-al-inicio';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { SelectorDeOrganizacionComponent } from './selector-de-organizacion';

const casa = { id: 'o1', name: 'Casa' };
const negocio = { id: 'o2', name: 'Negocio' };

describe('indicador de espacio', () => {
  const irAlInicio = vi.fn<() => void>();

  function montar(organizaciones: readonly { id: string; name: string }[]) {
    const transport = new TransportFalso()
      .responder('PUT /api/v1/session/organization', { body: {} })
      .responder('GET /api/v1/session/invitations', { body: [] });
    const montado = pruebaRender(SelectorDeOrganizacionComponent, {
      session: sesionDe(),
      transport,
      providers: [
        { provide: IR_AL_INICIO, useValue: irAlInicio },
        { provide: RemoteBootstrap, useValue: { pollSession: vi.fn() } },
      ],
    });
    montado.store.organization.set(casa);
    montado.store.organizations.set(organizaciones);
    montado.cambios();
    const raiz: HTMLElement = montado.fixture.nativeElement;
    const disparador = () => raiz.querySelector<HTMLButtonElement>('[data-testid="cambiar-organizacion"]');
    const abrir = async () => {
      disparador()!.click();
      montado.cambios();
      await montado.estable();
      return [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
    };
    return { ...montado, raiz, disparador, abrir, transport };
  }

  beforeEach(() => {
    irAlInicio.mockClear();
    localStorage.clear();
    document.querySelectorAll('.cdk-overlay-container').forEach((nodo) => nodo.replaceChildren());
  });

  it('con una sola organizacion solo muestra su nombre', () => {
    const { raiz, disparador } = montar([casa]);

    expect(raiz.textContent).toContain('Casa');
    expect(disparador()).toBeNull();
  });

  it('con varias abre la lista y marca la activa', async () => {
    const { disparador, abrir } = montar([casa, negocio]);

    expect(disparador()!.textContent).toContain('Cambiar de organización');
    const opciones = await abrir();

    expect(opciones.map((opcion) => opcion.textContent?.trim())).toEqual(['Casa', 'Negocio']);
    expect(opciones.map((opcion) => opcion.getAttribute('aria-checked'))).toEqual(['true', 'false']);
  });

  it('elegir otra pide el cambio y recarga', async () => {
    const { abrir, transport, estable } = montar([casa, negocio]);
    const opciones = await abrir();

    opciones[1].click();
    await estable();

    await vi.waitFor(() => expect(irAlInicio).toHaveBeenCalledOnce());
    const escrituras = transport.peticiones.filter((peticion) => peticion.method !== 'GET');
    expect(escrituras.map((peticion) => peticion.body)).toEqual([{ organizationId: 'o2' }]);
  });
});
