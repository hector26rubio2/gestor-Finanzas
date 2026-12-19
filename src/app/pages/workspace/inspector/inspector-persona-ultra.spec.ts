import { type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import type { ApiObligation } from '@core/api/obligations.api';
import { P } from '@core/modelo';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { afterEach, describe, expect, it } from 'vitest';
import { InspectorComponent } from './inspector';

const money = (amount: string) => ({ amount, currency: 'COP' });
function prestamo(id: string, nombre: string, persona: string): ApiObligation {
  return {
    id,
    counterparty: { id: persona, name: persona },
    description: nombre,
    openedOn: '2026-10-01',
    dueOn: '2026-11-01',
    direction: 2,
    currency: 'COP',
    status: 1,
    totalOutstanding: money('300000'),
    terms: { monthlyRate: 0, product: 1, cardMode: null, termMonths: 2 },
    entries: [
      { type: 1, date: '2026-10-01', principalDelta: money('400000'), movement: 'origen-' + id },
      { type: 4, date: '2026-11-01', principalDelta: money('-100000'), movement: 'abono-' + id },
    ],
    interestPolicies: [],
  };
}
describe('inspector de Personas ultrawide', () => {
  afterEach(() => document.body.querySelectorAll('.cdk-overlay-container *').forEach((n) => n.remove()));

  it('mantiene la ficha normal al salir del modo ultrawide y la recupera al volver', async () => {
    const prueba = pruebaRender(InspectorComponent, {
      session: sesionDe().conCapacidad(P.personas.editar),
      data: { people: [{ id: 'laura', name: 'Laura', owed: 0, owing: 0 }] },
      providers: [provideRouter([{ path: '**', children: [] }]) as unknown as Provider],
    });
    prueba.store.inspect('person', 'laura');
    const asentar = async (ultra: boolean) => {
      prueba.fixture.componentRef.setInput('personaEnUltra', ultra);
      prueba.cambios();
      await prueba.estable();
      prueba.cambios();
    };

    await asentar(true);
    expect(document.body.querySelector('[data-slot=inspector-persona-ultra]')).not.toBeNull();

    await asentar(false);
    expect(document.body.querySelector('[data-slot=inspector-persona-ultra]')).toBeNull();
    const ficha = document.body.querySelector('app-inspector-ficha-persona');
    expect(ficha?.querySelector('app-inspector-ficha-generica')?.textContent).toContain('Laura');
    expect(ficha?.querySelector('app-inspector-historial-persona')).not.toBeNull();
    expect(ficha?.querySelector('app-inspector-acciones button')).not.toBeNull();

    await asentar(true);
    expect(document.body.querySelector('[data-slot=inspector-persona-ultra]')).not.toBeNull();
    expect(document.body.querySelector('app-inspector-ficha-persona app-inspector-ficha-generica')).toBeNull();
  });

  it('abre un movimiento prellenado con la contraparte y el sentido, sin guardar', async () => {
    const prueba = pruebaRender(InspectorComponent, {
      session: sesionDe().conCapacidad(
        P.movimientos.crear,
        P.movimientos.creditos.crear,
        P.movimientos.prestamos.crear,
        P.personas.deudas.crear,
        P.personas.prestamos.crear,
      ),
      data: {
        people: [
          { id: 'laura', name: 'Laura', owed: 0, owing: 0 },
          { id: 'banco', name: 'Banco Andino', kind: 'institution', owed: 0, owing: 0 },
        ],
      },
      providers: [provideRouter([{ path: '**', children: [] }]) as unknown as Provider],
    });
    prueba.fixture.componentRef.setInput('personaEnUltra', true);
    const abrir = async (id: string) => {
      prueba.store.form.set(null);
      prueba.store.inspect('person', id);
      prueba.cambios();
      await prueba.estable();
      prueba.cambios();
    };
    const boton = (nombre: string) =>
      [...document.body.querySelectorAll<HTMLButtonElement>('[data-slot=inspector-persona-ultra] footer button')].find(
        (el) => el.textContent?.trim() === nombre,
      );

    await abrir('laura');
    boton('Prestar dinero')!.click();
    expect(prueba.store.form()).toEqual({ kind: 'expense', operationType: 'loan', counterpartyId: 'laura' });
    boton('Recibir préstamo')!.click();
    expect(prueba.store.form()).toEqual({ kind: 'income', operationType: 'loan', counterpartyId: 'laura' });

    await abrir('banco');
    expect(boton('Prestar dinero')).toBeUndefined();
    boton('Recibir préstamo')!.click();
    expect(prueba.store.form()).toEqual({ kind: 'income', operationType: 'credit', counterpartyId: 'banco' });
  });

  it('usa préstamos por persona exacta y permite volver desde un movimiento y abrir solo su formulario', async () => {
    const transport = new TransportFalso().responder('GET /api/v1/obligations', {
      body: [
        prestamo('primero', 'Préstamo uno', 'banco'),
        prestamo('segundo', 'Préstamo dos', 'banco'),
        prestamo('otro', 'No corresponde', 'otro-banco'),
      ],
    });
    const prueba = pruebaRender(InspectorComponent, {
      session: sesionDe().conCapacidad(
        P.personas.obligaciones.listar,
        P.personas.deudas.listar,
        P.movimientos.ver,
        P.movimientos.pagos.crear,
      ),
      data: {
        people: [
          { id: 'banco', name: 'Banco Andino', kind: 'institution', owed: 0, owing: 600000 },
          { id: 'otro-banco', name: 'Banco Andino', kind: 'institution', owed: 0, owing: 300000 },
        ],
        movements: [
          {
            id: 'origen-segundo',
            date: '2026-10-01',
            description: 'Desembolso dos',
            accountId: 'c1',
            category: '',
            kind: 'income',
            amount: 400000,
            status: 'confirmed',
          },
        ],
      },
      transport,
      providers: [provideRouter([{ path: '**', children: [] }]) as unknown as Provider],
    });
    const asentar = async () => {
      prueba.cambios();
      await prueba.estable();
      prueba.cambios();
    };
    const clic = async (selector: string, texto: string) => {
      const boton = [...document.body.querySelectorAll<HTMLButtonElement>(selector)].find((n) =>
        n.textContent?.includes(texto),
      );
      expect(boton).toBeDefined();
      boton!.click();
      await asentar();
    };
    transport.responder('GET /api/v1/people/debt-positions', { body: [] });
    prueba.store.organization.set({ id: 'org', name: 'QA' });
    prueba.fixture.componentRef.setInput('personaEnUltra', true);
    prueba.store.inspect('person', 'banco');
    await asentar();

    const lista = document.body.querySelector('[data-slot=prestamos-de-persona]')!;
    expect(lista.querySelectorAll('button')).toHaveLength(2);
    expect((lista as HTMLDetailsElement).open).toBe(true);
    lista.querySelector('summary')!.click();
    expect((lista as HTMLDetailsElement).open).toBe(false);
    lista.querySelector('summary')!.click();
    expect((lista as HTMLDetailsElement).open).toBe(true);
    expect(lista.textContent).not.toContain('No corresponde');
    await clic('[data-slot=prestamos-de-persona] button', 'Préstamo dos');
    expect(document.body.querySelector('[data-slot=prestamo-de-persona]')?.textContent).toContain('Préstamo dos');
    expect(document.body.querySelector('[data-slot=abonos-prestamo]')?.textContent).toContain('100.000');
    const resumen = document.body.querySelector('[data-slot=prestamo-de-persona]')!;
    expect(resumen.querySelector('[data-slot=cuotas-pagadas-del-prestamo]')?.textContent).toContain('0 / 2');
    expect(resumen.querySelector('[data-slot=cuotas-por-pagar-del-prestamo]')?.textContent).toContain('2');
    expect(resumen.querySelector('[data-condicion=tasa]')?.textContent).toMatch(/0\s*%\s*E\. M\./);
    const secciones = [...document.body.querySelectorAll<HTMLDetailsElement>('details[data-slot$="-prestamo"]')];
    expect(secciones).toHaveLength(3);
    expect(secciones.every((seccion) => !seccion.open)).toBe(true);
    const abonos = document.body.querySelector<HTMLDetailsElement>('[data-slot=abonos-prestamo]')!;
    abonos.querySelector('summary')!.click();
    expect(abonos.open).toBe(true);
    abonos.querySelector('summary')!.click();
    expect(abonos.open).toBe(false);
    document.body.querySelector<HTMLElement>('[data-slot=movimientos-prestamo] summary')!.click();
    await clic('[data-slot=movimientos-prestamo] button', 'Ver desembolso');
    expect(prueba.store.inspector()).toMatchObject({ type: 'movement', id: 'origen-segundo' });
    await clic('button', 'Volver a Préstamo dos');
    expect(document.body.querySelector('[data-slot=prestamo-de-persona]')?.textContent).toContain('Préstamo dos');
    await clic('[data-slot=prestamo-de-persona] button', 'Abonar');
    expect(prueba.store.form()).toMatchObject({ kind: 'debt-payment', targetId: 'segundo' });
    expect(transport.peticiones.every((p) => p.method === 'GET')).toBe(true);
  });
});
