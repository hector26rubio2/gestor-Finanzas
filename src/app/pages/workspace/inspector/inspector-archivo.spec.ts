import { type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import { datosDe } from '@testing/datos-de-prueba';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { InspectorComponent } from './inspector';
import { InspectorFachada } from './inspector.fachada';

const MOTIVO = 'No se puede archivar una persona con saldo pendiente en cualquier moneda.';
const PERSONA = { id: 'ana', displayName: 'Ana', alias: null, email: null, phone: null, notes: null, isActive: true };

describe('archivar desde el panel', () => {
  it('muestra el motivo del rechazo dentro del panel', async () => {
    const transport = new TransportFalso()
      .responder('GET /api/v1/people', { body: [PERSONA] })
      .responder('PUT /api/v1/people/ana', {
        error: { status: 409, title: MOTIVO, detail: MOTIVO, code: 'person.archive.outstanding' },
      });
    const montado = pruebaRender(InspectorComponent, {
      session: sesionDe().conCapacidad(P.personas.ver, P.personas.editar),
      data: datosDe({ people: [{ id: 'ana', name: 'Ana', owed: 0, owing: 0 }] }),
      providers: [provideRouter([]) as unknown as Provider, pantallaDe('expandido')],
      transport,
    });
    montado.store.organization.set({ id: 'o1', name: 'Personal' });
    montado.store.inspector.set({ type: 'person', id: 'ana' });
    montado.cambios();
    await montado.estable();
    const fachada = montado.fixture.debugElement.injector.get(InspectorFachada);

    fachada.pedirCambioEstadoPersona();
    montado.cambios();
    await fachada.confirmarEstadoPersona();
    montado.cambios();

    expect(document.body.querySelector('[data-slot="aviso-de-archivo"]')?.textContent).toContain(MOTIVO);
    expect(fachada.fechaDeOperacion('2026-12-24')).not.toContain('2026-12-24');
  });
});
