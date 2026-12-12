import { signal } from '@angular/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IR_AL_INICIO } from '@core/session/ir-al-inicio';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { Pantalla } from '@ui/pantalla';
import { SelectorDeOrganizacionComponent } from './selector-de-organizacion';

const LISTAR = 'GET /api/v1/session/invitations';
const ACEPTAR = 'POST /api/v1/session/invitations/o2/accept';
const RECHAZAR = 'POST /api/v1/session/invitations/o2/reject';

const casa = { id: 'o1', name: 'Casa' };
const negocio = { id: 'o2', name: 'Negocio' };
const invitacion = { organizationId: 'o2', organizationName: 'Negocio', roleName: 'Colaborador' };

describe('invitaciones en el indicador de espacio', () => {
  const irAlInicio = vi.fn<() => void>();

  function transporteCon(pendientes: readonly (typeof invitacion)[] = [invitacion]) {
    let respondidas = false;
    return new TransportFalso()
      .responder(LISTAR, () => ({ body: respondidas ? [] : pendientes }))
      .responder(ACEPTAR, () => {
        respondidas = true;
        return { body: { organization: casa, organizations: [casa, negocio] } };
      })
      .responder(RECHAZAR, () => {
        respondidas = true;
        return { body: undefined };
      })
      .responder('PUT /api/v1/session/organization', { body: {} });
  }

  async function montar(transport: TransportFalso) {
    const montado = pruebaRender(SelectorDeOrganizacionComponent, {
      session: sesionDe(),
      transport,
      providers: [
        { provide: Pantalla, useValue: { tamano: signal('expandido'), dispositivo: signal('escritorio') } },
        { provide: IR_AL_INICIO, useValue: irAlInicio },
        { provide: RemoteBootstrap, useValue: { pollSession: vi.fn() } },
      ],
    });
    montado.store.organization.set(casa);
    montado.store.organizations.set([casa]);
    const asentar = async () => {
      montado.cambios();
      await montado.estable();
      montado.cambios();
    };
    await asentar();
    const raiz: HTMLElement = montado.fixture.nativeElement;
    const disparador = () => raiz.querySelector<HTMLButtonElement>('[data-testid="cambiar-organizacion"]');
    const abrir = async () => {
      disparador()!.click();
      await asentar();
    };
    const pulsar = async (nombre: string) => {
      const boton = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
        (candidato) => (candidato.getAttribute('aria-label') ?? candidato.textContent?.trim()) === nombre,
      );
      expect(boton, nombre).toBeDefined();
      boton!.click();
      await asentar();
    };
    const dialogo = () => document.querySelector<HTMLElement>('[role="alertdialog"]');
    const escrituras = () =>
      transport.peticiones.filter((peticion) => peticion.method !== 'GET').map((peticion) => peticion.path);
    return { ...montado, raiz, disparador, abrir, pulsar, dialogo, escrituras, asentar };
  }

  beforeEach(() => {
    irAlInicio.mockClear();
    localStorage.clear();
    document.querySelectorAll('.cdk-overlay-container').forEach((nodo) => nodo.replaceChildren());
  });

  it('con una sola organizacion y una invitacion ofrece la lista con la cuenta visible', async () => {
    const { disparador, abrir } = await montar(transporteCon());

    expect(disparador()!.querySelector('[data-testid="cuenta-de-invitaciones"]')!.textContent?.trim()).toBe('1');
    expect(disparador()!.textContent).toContain('1 invitaciones pendientes');
    await abrir();

    const menu = document.querySelector('[role="menu"]')!;
    expect(menu.textContent).toContain('Negocio');
    expect(menu.textContent).toContain('Colaborador');
    expect(menu.querySelector('[aria-label="Aceptar la invitación de Negocio"]')).not.toBeNull();
    expect(menu.querySelector('[aria-label="Rechazar la invitación de Negocio"]')).not.toBeNull();
  });

  it('si falla la carga de invitaciones solo muestra el nombre y no avisa', async () => {
    const { raiz, disparador, store } = await montar(
      new TransportFalso().responder(LISTAR, { error: { status: 500 } }),
    );

    expect(raiz.textContent).toContain('Casa');
    expect(disparador()).toBeNull();
    expect(store.toast.texto()).toBe('');
  });

  it('aceptar suma la organizacion y ofrece cambiar ahora', async () => {
    const { abrir, pulsar, dialogo, escrituras, store, disparador } = await montar(transporteCon());
    await abrir();

    await pulsar('Aceptar la invitación de Negocio');

    expect(store.organizations()).toEqual([casa, negocio]);
    expect(disparador()!.querySelector('[data-testid="cuenta-de-invitaciones"]')).toBeNull();
    await vi.waitFor(() => expect(dialogo()?.textContent).toContain('Negocio'));
    expect(irAlInicio).not.toHaveBeenCalled();

    await pulsar('Cambiar ahora');

    await vi.waitFor(() => expect(irAlInicio).toHaveBeenCalledOnce());
    expect(escrituras()).toEqual(['/api/v1/session/invitations/o2/accept', '/api/v1/session/organization']);
  });

  it('aceptar y dejarlo para despues no cambia de organizacion', async () => {
    const { abrir, pulsar, dialogo, escrituras, store } = await montar(transporteCon());
    await abrir();
    await pulsar('Aceptar la invitación de Negocio');
    await vi.waitFor(() => expect(dialogo()).not.toBeNull());

    await pulsar('Más tarde');

    expect(escrituras()).toEqual(['/api/v1/session/invitations/o2/accept']);
    expect(store.organization()).toEqual(casa);
    expect(store.organizations()).toEqual([casa, negocio]);
  });

  it('rechazar pide confirmacion antes de enviar', async () => {
    const { abrir, pulsar, dialogo, escrituras, disparador } = await montar(transporteCon());
    await abrir();

    await pulsar('Rechazar la invitación de Negocio');

    await vi.waitFor(() => expect(dialogo()?.textContent).toContain('Negocio'));
    expect(escrituras()).toEqual([]);

    await pulsar('Rechazar');

    await vi.waitFor(() => expect(disparador()).toBeNull());
    expect(escrituras()).toEqual(['/api/v1/session/invitations/o2/reject']);
  });

  it('cancelar el rechazo conserva la invitacion', async () => {
    const { abrir, pulsar, dialogo, escrituras, disparador } = await montar(transporteCon());
    await abrir();
    await pulsar('Rechazar la invitación de Negocio');
    await vi.waitFor(() => expect(dialogo()).not.toBeNull());

    await pulsar('Cancelar');

    expect(escrituras()).toEqual([]);
    expect(disparador()).not.toBeNull();
  });

  it.each([
    [404, 'Esa invitación ya no está disponible.'],
    [500, 'No se pudo responder la invitación. Inténtalo de nuevo.'],
  ])('si aceptar falla con %i lo dice y vuelve a leer la lista', async (status, mensaje) => {
    const transport = transporteCon().responder(ACEPTAR, { error: { status } });
    const { abrir, pulsar, store, dialogo } = await montar(transport);
    await abrir();

    await pulsar('Aceptar la invitación de Negocio');

    await vi.waitFor(() => expect(store.toast.texto()).toBe(mensaje));
    expect(transport.peticiones.filter((peticion) => peticion.method === 'GET')).toHaveLength(2);
    expect(store.organizations()).toEqual([casa]);
    expect(dialogo()).toBeNull();
  });
});
