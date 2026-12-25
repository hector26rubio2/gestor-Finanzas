import { type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { P } from '@core/modelo';
import { addDaysToIso, todayIso } from '@core/utils/dates';
import { MovementKind } from '@core/utils/movement-kinds';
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

describe('Pago de tarjeta en los compromisos de Movimientos', () => {
  it('muestra la cuota del mes, no toda la deuda', async () => {
    const compra = addDaysToIso(todayIso(), -3);
    const transport = new TransportFalso()
      .responder(/^POST \/api\/v1\/movements\/search/, {
        body: {
          items: [
            {
              id: 'compra',
              date: compra,
              kind: MovementKind.cardPurchase,
              effect: 2,
              flow: 0,
              amount: {
                original: { amount: '300000', currency: 'COP' },
                base: { amount: '300000', currency: 'COP' },
                rate: '1',
              },
              links: { card: 't1' },
              linkNames: {},
              origin: 0,
              description: 'Televisor',
              createdAt: `${compra}T00:00:00Z`,
              installments: 3,
              paidInstallments: 0,
            },
          ],
          hasNext: false,
          size: 25,
          total: 1,
        },
      })
      .responder('GET /api/v1/recurrences', { body: [] })
      .responder('GET /api/v1/calendar/projected', { body: [] });
    const montado = pruebaRender(MovementsTabComponent, {
      session: sesionDe().sinCapacidades().conCapacidad(P.movimientos.ver, P.calendario.ver),
      providers: [provideRouter([]) as unknown as Provider, pantallaSimulada('expandido')],
      data: datosDe({
        accounts: [
          {
            id: 't1',
            name: 'Visa',
            type: 'credit',
            currency: 'COP',
            openingBalance: 0,
            limit: 5_000_000,
            dueDay: Number(addDaysToIso(todayIso(), 3).slice(8)),
            annualRate: 0,
          },
        ],
        movements: [
          {
            id: 'compra',
            date: compra,
            description: 'Televisor',
            accountId: 't1',
            category: 'Hogar',
            kind: 'expense',
            amount: -300000,
            installmentTotal: 3,
            status: 'confirmed',
          },
        ],
      }),
      transport,
    });
    montado.store.organization.set({ id: 'org-qa', name: 'Organización QA' });
    montado.store.remoteState.set('ready');
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      montado.cambios();
      await montado.estable();
    }
    const fachada = montado.fixture.debugElement.injector.get(MovementsFachada);

    const pago = fachada.compromisosPendientes().find((c) => c.compromiso.tipo === 'pago-tarjeta')!;

    expect(pago.compromiso.monto).toBe(100000);
    expect(pago.monto).toContain('100');
  });
});
