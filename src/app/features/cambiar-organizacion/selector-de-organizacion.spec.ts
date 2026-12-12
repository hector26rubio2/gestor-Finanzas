import { signal } from '@angular/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IR_AL_INICIO } from '@core/session/ir-al-inicio';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { Dispositivo, Pantalla } from '@ui/pantalla';
import { SelectorDeOrganizacionComponent } from './selector-de-organizacion';

const casa = { id: 'o1', name: 'Casa' };
const negocio = { id: 'o2', name: 'Negocio' };

describe('indicador de espacio', () => {
  const irAlInicio = vi.fn<() => void>();

  const invitacion = { organizationId: 'o9', organizationName: 'Fundación Horizonte', roleName: 'Colaborador' };

  function montar(
    organizaciones: readonly { id: string; name: string }[],
    dispositivo: Dispositivo = 'escritorio',
    invitaciones: readonly unknown[] = [],
  ) {
    const transport = new TransportFalso()
      .responder('PUT /api/v1/session/organization', { body: {} })
      .responder('GET /api/v1/session/invitations', { body: invitaciones });
    const montado = pruebaRender(SelectorDeOrganizacionComponent, {
      session: sesionDe(),
      transport,
      providers: [
        { provide: Pantalla, useValue: { tamano: signal('expandido'), dispositivo: signal(dispositivo) } },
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

  describe('en móvil', () => {
    const filas = () => [...document.querySelectorAll<HTMLElement>('[data-slot=fila-organizacion]')];

    async function abrirHoja(invitaciones: readonly unknown[] = []) {
      const montado = montar([casa, negocio], 'movil', invitaciones);
      await montado.estable();
      montado.cambios();
      montado.disparador()!.click();
      montado.cambios();
      await montado.estable();
      montado.cambios();
      return montado;
    }

    it('el disparador es solo icono de 44 px y abre una hoja con filas de 48 px', async () => {
      const montado = await abrirHoja();

      expect(montado.disparador()!.className).toContain('size-11');
      expect(montado.disparador()!.textContent).toContain('Cambiar de organización');
      expect(filas().map((fila) => fila.textContent?.trim())).toEqual(['Casa', 'Negocio']);
      expect(filas().every((fila) => fila.className.includes('min-h-12'))).toBe(true);
      expect(filas().map((fila) => fila.getAttribute('aria-checked'))).toEqual(['true', 'false']);
    });

    it('elegir otra cierra la hoja, pide el cambio y recarga', async () => {
      const montado = await abrirHoja();

      filas()[1].click();
      montado.cambios();
      await montado.estable();

      await vi.waitFor(() => expect(irAlInicio).toHaveBeenCalledOnce());
      expect(document.querySelector('[data-slot=hoja-contenido]')).toBeNull();
    });

    it('las invitaciones salen como filas con aceptar y rechazar de 44 px', async () => {
      const montado = await abrirHoja([invitacion]);
      montado.cambios();

      const aceptar = document.querySelector<HTMLButtonElement>(
        '[aria-label="Aceptar la invitación de Fundación Horizonte"]',
      );
      const rechazar = document.querySelector<HTMLButtonElement>(
        '[aria-label="Rechazar la invitación de Fundación Horizonte"]',
      );
      expect(aceptar?.className).toContain('min-h-11');
      expect(rechazar?.className).toContain('min-h-11');
      expect(document.querySelector('[data-slot=hoja-contenido]')?.textContent).toContain('Colaborador');
    });
  });
});
