import { type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { InspectorComponent } from '../../pages/workspace/inspector/inspector';

const dinero = (amount: string) => ({ amount, currency: 'COP' });

function obligacion(id: string, status: number, pendiente: string) {
  return {
    id,
    counterparty: { id: 'ana', name: 'Ana' },
    direction: 2,
    currency: 'COP',
    openedOn: '2026-08-15',
    dueOn: '2027-02-15',
    description: `Deuda ${id}`,
    status,
    totalOutstanding: dinero(pendiente),
    interestPolicies: [],
    entries: [
      { type: 1, date: '2026-08-15', principalDelta: dinero('300000') },
      ...(id === 'abierta'
        ? [{ type: 4, date: '2026-09-15', principalDelta: dinero('-50000'), note: 'Cuota de septiembre' }]
        : []),
    ],
    terms: null,
  };
}

async function montar(capacidades: string[]) {
  const transport = new TransportFalso()
    .responder('GET /api/v1/people/debt-positions', {
      body: [
        {
          counterparty: { id: 'ana', name: 'Ana' },
          receivable: dinero('0'),
          ownDebt: dinero('200000'),
          asOf: '2026-11-01',
        },
      ],
    })
    .responder('GET /api/v1/obligations', {
      body: [obligacion('abierta', 1, '200000'), obligacion('saldada', 2, '0')],
    });
  const montado = pruebaRender(InspectorComponent, {
    session: sesionDe().conCapacidad(
      P.personas.ver,
      P.personas.deudas.listar,
      P.personas.obligaciones.listar,
      ...capacidades,
    ),
    data: datosDe({ people: [{ id: 'ana', name: 'Ana', owed: 0, owing: 0 }] }),
    providers: [provideRouter([{ path: '**', children: [] }]) as unknown as Provider],
    transport,
  });
  montado.store.organization.set({ id: 'o1', name: 'Personal' });
  montado.store.remoteState.set('ready');
  montado.fixture.componentRef.setInput('personaEnUltra', true);
  montado.store.inspect('person', 'ana');
  for (let i = 0; i < 3; i++) {
    montado.cambios();
    await montado.estable();
  }
  const raiz = document.body.querySelector<HTMLElement>('[data-slot=inspector-persona-ultra]')!;
  return { ...montado, raiz };
}

function abrirDeuda(raiz: HTMLElement, nombre: string) {
  [...raiz.querySelectorAll<HTMLButtonElement>('[data-tour=persona-prestamo-detalle]')]
    .find((boton) => boton.textContent?.includes(nombre))!
    .click();
}

const botones = (raiz: HTMLElement) =>
  [...raiz.querySelectorAll<HTMLButtonElement>('[data-slot=prestamo-de-persona] button')].filter(
    (boton) => boton.textContent?.trim() === 'Abonar',
  );

describe('Personas, abono a una deuda', () => {
  it('cada deuda abierta ofrece abonar; la saldada no', async () => {
    const { raiz, cambios } = await montar([P.movimientos.pagos.crear]);
    abrirDeuda(raiz, 'Deuda abierta');
    cambios();

    expect(botones(raiz)).toHaveLength(1);
    raiz.querySelector<HTMLButtonElement>('button')!.click();
    cambios();
    abrirDeuda(raiz, 'Deuda saldada');
    cambios();
    expect(botones(raiz)).toHaveLength(0);
  });

  it('al pulsar abonar abre el formulario de abono de esa deuda', async () => {
    const { raiz, store, cambios } = await montar([P.movimientos.pagos.crear]);
    abrirDeuda(raiz, 'Deuda abierta');
    cambios();

    botones(raiz)[0].click();

    expect(store.form()).toMatchObject({ kind: 'debt-payment', targetId: 'abierta' });
  });

  it('sin permiso de pagos ni de crear movimientos no hay botón', async () => {
    const { raiz, cambios } = await montar([]);
    abrirDeuda(raiz, 'Deuda abierta');
    cambios();

    expect(botones(raiz)).toHaveLength(0);
  });

  it('muestra en el historial cada abono con su motivo', async () => {
    const { raiz, cambios } = await montar([P.movimientos.pagos.crear]);
    abrirDeuda(raiz, 'Deuda abierta');
    cambios();

    const historial = raiz.querySelector('[data-slot="abonos-prestamo"]')?.textContent?.replace(/\s+/g, ' ') ?? '';
    expect(historial).toMatch(/15 de sept/i);
    expect(historial).toMatch(/50[.,]000/);
    expect(historial).toContain('Cuota de septiembre');
  });
});
