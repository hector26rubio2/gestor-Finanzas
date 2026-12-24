import { type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { P } from '@core/modelo';
import { addDaysToIso, todayIso } from '@core/utils/dates';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { pantallaSimulada } from '@testing/montaje-de-movimientos';
import { MovementsTabComponent } from './movements-tab';
import { MovementsFachada } from './movements.fachada';

const fecha = addDaysToIso(todayIso(), -2);
const recurrente = {
  id: 'recurrente-qa',
  name: 'Arriendo QA',
  kind: 2,
  amount: { amount: '900000', currency: 'COP' },
  target: {},
  sourceAccount: 'cuenta-1',
  isActive: true,
  materializedOccurrences: [] as string[],
};
const ocurrencia = {
  recurrence: { id: recurrente.id, name: recurrente.name },
  occurrence: fecha,
  amount: recurrente.amount,
  kind: recurrente.kind,
};

async function montar(permiso: boolean) {
  let confirmada = false;
  const transport = new TransportFalso()
    .responder(/^POST \/api\/v1\/movements\/search/, { body: { items: [], hasNext: false, size: 25, total: 0 } })
    .responder('GET /api/v1/recurrences', () => ({
      body: [{ ...recurrente, materializedOccurrences: confirmada ? [fecha] : [] }],
    }))
    .responder('GET /api/v1/calendar/projected', () => ({ body: confirmada ? [] : [ocurrencia] }))
    .responder('POST /api/v1/recurrences/recurrente-qa/materializations', () => {
      confirmada = true;
      return { body: { occurrence: fecha, movements: ['mov-qa'] } };
    });
  const montado = pruebaRender(MovementsTabComponent, {
    session: sesionDe()
      .sinCapacidades()
      .conCapacidad(
        P.movimientos.ver,
        P.calendario.ver,
        P.calendario.recurrencias.listar,
        ...(permiso ? [P.calendario.proyecciones.crear] : []),
      ),
    providers: [provideRouter([]) as unknown as Provider, pantallaSimulada('expandido')],
    data: datosDe({ movements: [] }),
    transport,
  });
  montado.store.organization.set({ id: 'org-qa', name: 'Organización QA' });
  montado.cambios();
  await montado.estable();
  montado.cambios();
  const fachada = montado.fixture.debugElement.injector.get(MovementsFachada);
  return { ...montado, fachada };
}

describe('Confirmar un compromiso recurrente desde Movimientos', () => {
  it('la ocurrencia vencida se confirma con permiso y no se vuelve a ofrecer', async () => {
    const { fixture, estable, cambios, transport, fachada } = await montar(true);
    fixture.nativeElement.querySelector('[data-slot="compromisos-alternar"]').click();
    cambios();
    const boton = [...(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)].find((b) =>
      b.textContent?.includes('Arriendo QA'),
    );
    expect(boton).toBeDefined();
    boton!.click();
    cambios();
    await estable();
    cambios();
    const accion = [...document.body.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Confirmar ocurrencia',
    );
    expect(accion).toBeDefined();
    expect(transport.peticiones.filter((p) => p.path.endsWith('/materializations'))).toHaveLength(0);
    accion!.click();
    cambios();
    const formulario = document.body.querySelector<HTMLFormElement>('[data-slot=confirmar-recurrente]');
    expect(formulario).not.toBeNull();
    formulario!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await estable();
    cambios();
    const posts = transport.peticiones.filter((p) => p.path.endsWith('/materializations'));
    expect(posts).toHaveLength(1);
    expect(posts[0].body).toMatchObject({ occurrence: fecha });
    expect(fachada.compromisosPendientes().some((c) => c.compromiso.origenId === recurrente.id)).toBe(false);
    expect(await fachada.confirmarRecurrente(ocurrencia)).toBe(false);
    expect(transport.peticiones.filter((p) => p.path.endsWith('/materializations'))).toHaveLength(1);
  });

  it('sin permiso nunca envía el POST', async () => {
    const { facade, transport } = await montar(false).then((m) => ({ facade: m.fachada, transport: m.transport }));
    expect(await facade.confirmarRecurrente(ocurrencia)).toBe(false);
    expect(transport.peticiones.filter((p) => p.path.endsWith('/materializations'))).toHaveLength(0);
  });
});
