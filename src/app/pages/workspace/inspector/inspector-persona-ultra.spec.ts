import { type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import type { ApiObligation } from '@core/api/obligations.api';
import { P } from '@core/modelo';
import { FEATURES } from '@core/state';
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

  it.each([false, true])(
    'conserva los importes y muestra el reparto reversado al reconsultar el historial (%s)',
    async (ultra) => {
      const compra = {
        id: 'reparto',
        purchaseMovement: 'compra',
        card: { id: 'visa', name: 'Visa' },
        date: '2026-10-01',
        description: 'Mercado compartido',
        total: money('1000'),
        allocation: {
          shares: [{ share: { counterparty: { id: 'laura', name: 'Laura' } }, amount: money('400') }],
          holderPortion: money('600'),
        },
        createdAt: '2026-10-01T12:00:00Z',
      };
      const transport = new TransportFalso().responder('GET /api/v1/shared-purchases', { body: [compra] });
      const prueba = pruebaRender(InspectorComponent, {
        session: sesionDe().conCapacidad(P.personas.compras.listar),
        data: { people: [{ id: 'laura', name: 'Laura', owed: 0, owing: 0 }] },
        transport,
        providers: [
          provideRouter([{ path: '**', children: [] }]) as unknown as Provider,
          { provide: FEATURES, useValue: { enabled: (feature: string) => feature === 'people.history' } },
        ],
      });
      prueba.fixture.componentRef.setInput('personaEnUltra', ultra);
      const actualizar = async () => {
        prueba.cambios();
        await prueba.estable();
        prueba.cambios();
      };
      prueba.store.inspect('person', 'laura');
      await actualizar();
      const historial = () => document.body.querySelector('app-inspector-historial-persona');
      expect(historial()?.textContent).toContain('Mercado compartido');
      expect(historial()?.textContent).toContain('400');
      expect(historial()?.textContent).toContain('1.000');
      expect(historial()?.querySelector('[data-slot=compra-reversada]')).toBeNull();
      prueba.store.inspector.set(null);
      await actualizar();
      transport.responder('GET /api/v1/shared-purchases', { body: [{ ...compra, reversedBy: 'reverso' }] });
      prueba.store.inspect('person', 'laura');
      await actualizar();
      expect(historial()?.textContent).toContain('Mercado compartido');
      expect(historial()?.textContent).toContain('400');
      expect(historial()?.textContent).toContain('1.000');
      expect(historial()?.querySelector('[data-slot=compra-reversada]')?.textContent).toContain('Reversado');
      expect(transport.peticiones.filter((p) => p.path === '/api/v1/shared-purchases')).toHaveLength(2);
    },
  );

  it.each([false, true])('confirma explicitamente el corte y permite abrir el snapshot emitido (%s)', async (ultra) => {
    const liquidacion = {
      id: 'corte-1',
      counterparty: { id: 'laura', name: 'Laura' },
      period: { start: '2026-12-01', end: '2026-12-23' },
      cutOff: '2026-12-23',
      currency: 'COP',
      openingBalance: money('2000'),
      charges: money('1000'),
      interest: money('20'),
      payments: money('1020'),
      closingBalance: money('2000'),
      issuedAt: '2026-12-23T13:00:00Z',
    };
    const transport = new TransportFalso()
      .responder('GET /api/v1/settlements', { body: [] })
      .responder('POST /api/v1/settlements', { body: liquidacion });
    const prueba = pruebaRender(InspectorComponent, {
      session: sesionDe()
        .sinCapacidades()
        .conCapacidad(P.personas.liquidaciones.crear, P.personas.liquidaciones.listar),
      data: { people: [{ id: 'laura', name: 'Laura', owed: 2000, owing: 0 }] },
      transport,
      providers: [
        provideRouter([{ path: '**', children: [] }]) as unknown as Provider,
        { provide: FEATURES, useValue: { enabled: (feature: string) => feature === 'people.history' } },
      ],
    });
    prueba.store.organization.set({ id: 'org-a', name: 'Prueba' });
    prueba.fixture.componentRef.setInput('personaEnUltra', ultra);
    prueba.store.inspect('person', 'laura');
    const actualizar = async () => {
      prueba.cambios();
      await prueba.estable();
      prueba.cambios();
    };
    await actualizar();
    const click = () => document.body.querySelector<HTMLButtonElement>('[data-slot=pedir-liquidacion]')!.click();
    const posts = () => transport.peticiones.filter((p) => p.method === 'POST' && p.path === '/api/v1/settlements');
    const dialogo = () => document.body.querySelector<HTMLElement>('[role=alertdialog]');
    click();
    await actualizar();
    expect(posts()).toHaveLength(0);
    expect(dialogo()?.textContent).toContain('Laura');
    const botones = () => [...dialogo()!.querySelectorAll<HTMLButtonElement>('button')];
    botones()
      .find((b) => b.textContent?.trim() === 'Cancelar')!
      .click();
    await actualizar();
    expect(posts()).toHaveLength(0);
    click();
    await actualizar();
    botones()
      .find((b) => b.textContent?.trim() === 'Generar corte de saldo')!
      .click();
    await actualizar();
    expect(posts()).toHaveLength(1);
    const hoy = prueba.store.hoy();
    expect(posts()[0].body).toMatchObject({
      counterparty: 'laura',
      period: { start: hoy.slice(0, 7) + '-01', end: hoy },
      cutOff: hoy,
      currency: 'COP',
    });
    const ficha = document.body.querySelector<HTMLDetailsElement>('[data-slot=liquidacion-detalle]');
    expect(ficha).not.toBeNull();
    ficha!.querySelector('summary')!.click();
    expect(ficha!.open).toBe(true);
    expect(ficha!.textContent).toContain('Saldo inicial');
    expect(ficha!.textContent).toContain('Cargos');
    expect(ficha!.textContent).toContain('Intereses');
    expect(ficha!.textContent).toContain('Abonos');
    expect(ficha!.textContent).toContain('2.000');
    expect(transport.peticiones.filter((p) => p.method === 'GET' && p.path === '/api/v1/settlements')).toHaveLength(1);
  });

  it('una lectura anterior al POST no elimina el corte recien emitido', async () => {
    const liquidacion = {
      id: 'corte-tardio',
      counterparty: { id: 'laura', name: 'Laura' },
      period: { start: '2026-12-01', end: '2026-12-23' },
      cutOff: '2026-12-23',
      currency: 'COP',
      openingBalance: money('0'),
      charges: money('1000'),
      interest: money('0'),
      payments: money('0'),
      closingBalance: money('1000'),
      issuedAt: '2026-12-23T13:00:00Z',
    };
    const transport = new TransportFalso()
      .responder('GET /api/v1/settlements', { body: [] })
      .responder('POST /api/v1/settlements', { body: liquidacion });
    const prueba = pruebaRender(InspectorComponent, {
      session: sesionDe()
        .sinCapacidades()
        .conCapacidad(P.personas.liquidaciones.crear, P.personas.liquidaciones.listar),
      data: { people: [{ id: 'laura', name: 'Laura', owed: 1000, owing: 0 }] },
      transport,
      providers: [
        provideRouter([{ path: '**', children: [] }]) as unknown as Provider,
        { provide: FEATURES, useValue: { enabled: (feature: string) => feature === 'people.history' } },
      ],
    });
    prueba.store.organization.set({ id: 'org-a', name: 'Prueba' });
    prueba.store.inspect('person', 'laura');
    prueba.cambios();
    await prueba.estable();
    transport.responder('GET /api/v1/settlements', { body: [], latenciaMs: 50 });
    const pendiente = prueba.component.f['cargarHistorialDePersona']('laura');
    prueba.component.f.pedirLiquidacion();
    await prueba.component.f.issueSelectedSettlement();
    expect(prueba.component.f.personSettlements()?.map((l) => l.id)).toEqual(['corte-tardio']);
    await pendiente;
    expect(prueba.component.f.personSettlements()?.map((l) => l.id)).toEqual(['corte-tardio']);
  });

  it('un cambio de persona u organizacion invalida una confirmacion anterior', async () => {
    const transport = new TransportFalso();
    const prueba = pruebaRender(InspectorComponent, {
      session: sesionDe().sinCapacidades().conCapacidad(P.personas.liquidaciones.crear),
      data: {
        people: [
          { id: 'laura', name: 'Laura', owed: 0, owing: 0 },
          { id: 'juan', name: 'Juan', owed: 0, owing: 0 },
        ],
      },
      transport,
      providers: [provideRouter([{ path: '**', children: [] }]) as unknown as Provider],
    });
    prueba.store.organization.set({ id: 'org-a', name: 'Prueba' });
    prueba.store.inspect('person', 'laura');
    prueba.cambios();
    prueba.component.f.pedirLiquidacion();
    prueba.store.inspect('person', 'juan');
    await prueba.component.f.issueSelectedSettlement();
    expect(transport.peticiones.filter((p) => p.method === 'POST')).toHaveLength(0);
    prueba.component.f.pedirLiquidacion();
    prueba.store.organization.set({ id: 'org-b', name: 'Otra' });
    await prueba.component.f.issueSelectedSettlement();
    expect(transport.peticiones.filter((p) => p.method === 'POST')).toHaveLength(0);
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

describe('anulación de corte de saldo', () => {
  it.each([false, true])('confirma motivo y conserva el snapshot original (%s)', async (ultra) => {
    const corte = {
      id: 'corte',
      counterparty: { id: 'laura', name: 'Laura' },
      period: { start: '2026-12-01', end: '2026-12-23' },
      cutOff: '2026-12-23',
      currency: 'COP',
      openingBalance: money('2000'),
      charges: money('1000'),
      interest: money('0'),
      payments: money('0'),
      closingBalance: money('3000'),
      issuedAt: '2026-12-23T13:00:00Z',
    };
    const transport = new TransportFalso()
      .responder('GET /api/v1/settlements', { body: [corte] })
      .responder('POST /api/v1/settlements/corte/cancel', {
        body: { ...corte, cancelledAt: '2026-12-23T15:00:00Z', cancelledBy: 'u', cancellationReason: 'Rectificación' },
      });
    const prueba = pruebaRender(InspectorComponent, {
      session: sesionDe()
        .sinCapacidades()
        .conCapacidad(P.personas.liquidaciones.listar, P.personas.liquidaciones.deshabilitar),
      data: { people: [{ id: 'laura', name: 'Laura', owed: 3000, owing: 0 }] },
      transport,
      providers: [
        provideRouter([{ path: '**', children: [] }]) as unknown as Provider,
        { provide: FEATURES, useValue: { enabled: (feature: string) => feature === 'people.history' } },
      ],
    });
    prueba.store.organization.set({ id: 'org-a', name: 'Prueba' });
    prueba.fixture.componentRef.setInput('personaEnUltra', ultra);
    prueba.store.inspect('person', 'laura');
    const actualiza = async () => {
      prueba.cambios();
      await prueba.estable();
      prueba.cambios();
    };
    await actualiza();
    const ficha = () => document.body.querySelector<HTMLDetailsElement>('[data-slot=liquidacion-detalle]')!;
    ficha().open = true;
    const boton = () => ficha().querySelector<HTMLButtonElement>('[data-slot=anular-liquidacion]');
    const posts = () =>
      transport.peticiones.filter((p) => p.method === 'POST' && p.path === '/api/v1/settlements/corte/cancel');
    expect(boton()).not.toBeNull();
    boton()!.click();
    await actualiza();
    expect(posts()).toHaveLength(0);
    const confirmar = () => ficha().querySelector<HTMLButtonElement>('[data-slot=confirmar-anular-liquidacion]')!;
    expect(confirmar().disabled).toBe(true);
    const textarea = ficha().querySelector<HTMLTextAreaElement>('textarea')!;
    textarea.value = ' Rectificación ';
    textarea.dispatchEvent(new Event('input'));
    await actualiza();
    expect(confirmar().disabled).toBe(false);
    confirmar().click();
    await actualiza();
    expect(posts()).toHaveLength(1);
    expect(posts()[0].body).toEqual({ reason: 'Rectificación' });
    expect(ficha().textContent).toContain('Anulada');
    expect(ficha().textContent).toContain('Rectificación');
    expect(ficha().textContent).toContain('3.000');
    expect(boton()).toBeNull();
  });
});
