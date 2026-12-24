import { Component, inject } from '@angular/core';
import { ApiMovement } from '@core/api';
import { CashFlow, EconomicEffect, MovementKind } from '@core/utils/movement-kinds';
import { MovementCommands } from '@core/state';
import { P } from '@core/modelo';
import { MovementsBookService } from './movements-book.service';
import { TableFilter } from '@ui/data-table';
import { describe, expect, it } from 'vitest';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';

const sesionConPermisos = sesionDe().conCapacidad(P.movimientos.ver).conTodosLosPermisos();

@Component({ selector: 'prueba-libro-movimientos', template: '' })
class ComponenteLibro {
  readonly comandos = inject(MovementCommands);
  readonly book = inject(MovementsBookService);
}

/**
 * Fábrica de ApiMovement para las respuestas del transport falso:
 * replica la forma cruda del backend (montos como string, links/linkNames).
 * (Misma forma que usa movement-commands.spec.ts para el /movements de alta.)
 */
function apiMovement(opts: { id: string } & Partial<ApiMovement>): ApiMovement {
  return {
    date: '2026-10-20',
    kind: MovementKind.expense,
    effect: EconomicEffect.expense,
    flow: CashFlow.outflow,
    amount: {
      original: { amount: '45900', currency: 'COP' },
      base: { amount: '45900', currency: 'COP' },
      rate: '1',
      rateAsOf: '2026-09-25',
    },
    cardBucket: null,
    purchaseApr: null,
    links: {},
    linkNames: {},
    ...opts,
  } as ApiMovement;
}

/** Página del /movements/search con los ids dados (orden del servidor, sin el backdated). */
function paginaCon(ids: readonly string[], total = ids.length) {
  return {
    body: {
      items: ids.map((id) =>
        apiMovement({
          id,
          date: '2026-10-20',
          links: { account: 'cuenta-1' },
          linkNames: { account: { id: 'cuenta-1', name: 'Ahorros' } },
        }),
      ),
      page: 1,
      size: 25,
      total,
      totalPages: 1,
      hasNext: false,
      nextCursor: null,
    },
  };
}

describe('Flujo de cuentas en Movimientos', () => {
  it('muestra la salida del aporte sin sumarla a gastos y conserva los totales al paginar', async () => {
    const money = (amount: string) => ({ amount, currency: 'COP' });
    const primera = paginaCon(['aporte'], 2).body;
    const transport = new TransportFalso().responder('POST /api/v1/movements/search', {
      body: {
        ...primera,
        totals: {
          income: money('0'),
          expense: money('0'),
          net: money('0'),
          activeCount: 1,
          cashIn: money('0'),
          cashOut: money('90000'),
          cashNet: money('-90000'),
        },
      },
    });
    const { component, store } = pruebaRender(ComponenteLibro, { transport, session: sesionConPermisos });
    store.organization.set({ id: 'org-1', name: 'Prueba' });
    component.book.filtroDeVista.set({ tipo: 'todos', categoria: null, posiciones: ['cdt'] });
    await component.book.loadMovementPage(1);
    const esperado = {
      income: 0,
      expense: 0,
      activeCount: 1,
      flujoDeCuentas: { entradas: 0, salidas: 90000, neto: -90000 },
    };
    expect(store.remoteMovementTotals()).toEqual(esperado);
    transport.responder('POST /api/v1/movements/search', paginaCon(['otra']));
    await component.book.loadMovementPage(2);
    expect(store.remoteMovementTotals()).toEqual(esperado);
  });
});

describe('Filtro por inversión en el libro', () => {
  it('filtra tanto la página como el CSV por el id exacto de la posición', async () => {
    const posiciones = ['11111111-2222-3333-4444-555555555555'];
    const transport = new TransportFalso().responder('POST /api/v1/movements/search', paginaCon(['aporte']));
    const { component, store } = pruebaRender(ComponenteLibro, { transport, session: sesionConPermisos });
    store.organization.set({ id: 'org-1', name: 'Prueba' });
    component.book.filtroDeVista.set({ tipo: 'todos', categoria: null, posiciones });
    await component.book.loadMovementPage(1);
    await component.book.obtenerFilasParaExportar();
    const consultas = transport.peticiones.filter((peticion) => peticion.path === '/api/v1/movements/search');
    expect(consultas.length).toBeGreaterThanOrEqual(2);
    for (const consulta of consultas.slice(-2))
      expect(consulta.body).toMatchObject({ filter: { positions: posiciones } });
  });
});

describe('MovementsBookService — columnas de entrada/salida y cuotas', () => {
  it('un saldo inicial de una cuenta de ahorros es una entrada sin cuotas; solo una compra con tarjeta lleva "Una cuota"', () => {
    const { store, component } = pruebaRender(ComponenteLibro, {
      data: datosDe(),
      transport: new TransportFalso(),
      session: sesionConPermisos,
    });
    store.data.update((data) => ({
      ...data,
      accounts: [
        { id: 'ahorros', name: 'Ahorros Bancolombia', type: 'savings', currency: 'COP' } as never,
        { id: 'visa', name: 'Visa', type: 'credit', currency: 'COP' } as never,
      ],
      movements: [
        {
          id: 'saldo-inicial',
          date: '2026-10-28',
          description: 'Saldo inicial',
          accountId: 'ahorros',
          category: '',
          kind: 'income',
          status: 'confirmed',
          amount: 2_000_000,
        },
        {
          id: 'compra',
          date: '2026-10-28',
          description: 'Mercado',
          accountId: 'visa',
          category: 'Mercado',
          kind: 'expense',
          status: 'confirmed',
          amount: -50_000,
        },
      ],
    }));

    const fila = (id: string) => component.book.movementRows().find((f) => f.id === id)!;
    expect(fila('saldo-inicial')['effect']).toBe('Entrada');
    expect(fila('saldo-inicial')['financing']).toBe('—');
    expect(fila('compra')['effect']).toBe('Salida');
    expect(fila('compra')['financing']).toBe('Una cuota');
    expect(fila('saldo-inicial')['recurrence']).toBe('—');
    expect(fila('saldo-inicial')['product']).toBe('Débito');
    expect(fila('compra')['product']).toBe('Crédito');
  });

  it('muestra crédito o débito en la tabla y conserva moneda como detalle opcional', () => {
    const { component, cambios } = pruebaRender(ComponenteLibro, { data: datosDe(), session: sesionConPermisos });
    cambios();
    const ocultas = component.book
      .movementColumns()
      .filter((columna) => columna.hidden)
      .map((columna) => columna.key);
    expect(ocultas).toEqual(['currency']);
    expect(component.book.movementColumns().find((columna) => columna.key === 'description')?.hideable).toBe(false);
  });

  it('en escritorio muestra fecha, descripción, cuenta, estado e importe y deja el resto en Columnas', () => {
    const { component, cambios } = pruebaRender(ComponenteLibro, { data: datosDe(), session: sesionConPermisos });
    cambios();
    const columnas = component.book.movementColumns();
    const visibles = (dispositivo: 'escritorio' | 'ultra') =>
      columnas
        .filter((columna) => !columna.visibleEn || columna.visibleEn.includes(dispositivo))
        .map((columna) => columna.key);
    expect(visibles('escritorio')).toEqual(['date', 'description', 'account', 'status', 'amount']);
    expect(visibles('ultra')).toEqual([
      'date',
      'description',
      'category',
      'account',
      'financing',
      'counterparty',
      'responsibility',
      'status',
      'amount',
    ]);
  });

  it('cada fila trae el tipo del importe, su valor absoluto y el icono y color de la categoría', () => {
    const { store, component } = pruebaRender(ComponenteLibro, {
      data: datosDe(),
      transport: new TransportFalso(),
      session: sesionConPermisos,
    });
    store.data.update((data) => ({
      ...data,
      movements: [
        {
          id: 'cafe',
          date: '2026-10-01',
          description: 'Café',
          accountId: data.accounts[0]?.id ?? '',
          category: 'Alimentación',
          kind: 'expense',
          status: 'confirmed',
          amount: -12_000,
        },
      ],
    }));
    const fila = component.book.movementRows().find((f) => f.id === 'cafe')!;
    expect(fila['tipo']).toBe('gasto');
    expect(fila['amountAbs']).toBe(store.money(12_000));
    expect(typeof fila['categoryIcon']).toBe('string');
  });

  it('una fila de entrada sin efecto económico propio lleva tipo ingreso y una transferencia queda neutra', () => {
    const { store, component } = pruebaRender(ComponenteLibro, {
      data: datosDe(),
      transport: new TransportFalso(),
      session: sesionConPermisos,
    });
    const base = {
      date: '2026-10-01',
      description: 'Abono',
      accountId: store.data().accounts[0]?.id ?? '',
      category: 'Alimentación',
      status: 'confirmed' as const,
    };
    store.data.update((data) => ({
      ...data,
      movements: [
        { ...base, id: 'abono', kind: 'payment', amount: 25_000 },
        { ...base, id: 'traslado', kind: 'payment', movementSubtype: 'transfer', amount: 25_000 },
      ],
    }));
    const fila = (id: string) => component.book.movementRows().find((f) => f.id === id)!;
    expect(fila('abono')['tipo']).toBe('ingreso');
    expect(fila('traslado')['tipo']).toBe('neutro');
  });

  it('un movimiento recurrente muestra el chulito con su frecuencia', () => {
    const { store, component } = pruebaRender(ComponenteLibro, {
      data: datosDe(),
      transport: new TransportFalso(),
      session: sesionConPermisos,
    });
    store.data.update((data) => ({
      ...data,
      movements: [
        {
          id: 'arriendo',
          date: '2026-10-01',
          description: 'Arriendo',
          accountId: data.accounts[0]?.id ?? '',
          category: 'Vivienda',
          kind: 'expense',
          status: 'confirmed',
          amount: -1_200_000,
          recurring: true,
          recurrence: 'monthly',
        },
      ],
    }));

    expect(component.book.movementRows().find((f) => f.id === 'arriendo')!['recurrence']).toBe('✓ Mensual');
  });
});

describe('MovementsBookService — refetch tras el invalidado del listado (ticket 27)', () => {
  it('el refetch tras navegar conserva el movimiento recién guardado fuera de página 1: el libro no lo oculta', async () => {
    // Servidor: la página 1 (orden por fecha desc) no incluye el movimiento
    // backdated; el total del servidor SÍ lo cuenta → KPIs vs libro desalineados.
    const transport = new TransportFalso()
      .responder('POST /api/v1/movements', {
        body: apiMovement({ id: 'mov-backdated', date: '2026-01-05', links: { account: 'cuenta-2' } }),
      })
      .responder('POST /api/v1/movements/search', paginaCon(['mov-1'], 2));

    const { store, component, cambios } = pruebaRender(ComponenteLibro, {
      data: datosDe(),
      transport,
      session: sesionConPermisos,
    });
    cambios();

    // Alta con fecha vieja: copia optimista + invalidación del listado remoto.
    await component.comandos.asentar({
      tipo: 'gasto',
      fecha: '2026-01-05',
      descripcion: 'Arreglo del garage',
      cuentaId: 'cuenta-2',
      monto: 45900,
      categoria: 'Mercado',
      recurrente: false,
    });
    expect(component.book.movementRows().map((fila) => (fila['raw'] as { id: string }).id)).toContain('mov-backdated');

    // Navegar al libro: el guard llama asegurarPrimeraPagina (routes.ts).
    await component.book.asegurarPrimeraPagina();

    // Criterio: el libro no muestra menos de lo que el usuario acaba de guardar.
    const ids = component.book.movementRows().map((fila) => (fila['raw'] as { id: string }).id);
    expect(ids).toContain('mov-1');
    expect(ids).toContain('mov-backdated');
    // Y el total del servidor nunca mintió: 2 números (mov-1 + mov-backdated).
    expect(store.remoteMovementTotal()).toBe(2);
  });

  it('con filtros fijados de servidor (pinned) activos el refetch no hereda movimientos fuera de filtro', async () => {
    const transport = new TransportFalso()
      .responder('POST /api/v1/movements', {
        body: apiMovement({ id: 'mov-backdated', date: '2026-01-05', links: { account: 'cuenta-2' } }),
      })
      .responder('POST /api/v1/movements/search', paginaCon(['mov-1'], 2));

    const { component, cambios } = pruebaRender(ComponenteLibro, {
      data: datosDe(),
      transport,
      session: sesionConPermisos,
    });
    cambios();

    await component.comandos.asentar({
      tipo: 'gasto',
      fecha: '2026-01-05',
      descripcion: 'Arreglo del garage',
      cuentaId: 'cuenta-2',
      monto: 45900,
      categoria: 'Mercado',
      recurrente: false,
    });

    // El usuario fija un filtro de fecha antes del refetch: la página del servidor manda.
    component.book.pinned.set([{ field: 'date', value: '10/2026' } as TableFilter]);
    await component.book.loadMovementPage(1);

    const ids = component.book.movementRows().map((fila) => (fila['raw'] as { id: string }).id);
    expect(ids).toEqual(['mov-1']);
  });

  it('la paginación normal (sin invalidación) no fusiona: cada página carga su listado limpio', async () => {
    const transport = new TransportFalso().responder('POST /api/v1/movements/search', paginaCon(['mov-grupo-2'], 42));
    const { component, cambios } = pruebaRender(ComponenteLibro, {
      data: datosDe(),
      transport,
      session: sesionConPermisos,
    });
    cambios();

    // Navegación de página con cursor: sin invalidación previa.
    await component.book.loadMovementPage(2);

    const ids = component.book.movementRows().map((fila) => (fila['raw'] as { id: string }).id);
    expect(ids).toEqual(['mov-grupo-2']);
  });
});

describe('MovementsBookService — fallo al cargar una página', () => {
  it('guarda el motivo del fallo y lo limpia cuando el reintento carga la página', async () => {
    const transport = new TransportFalso();
    const { component, cambios } = pruebaRender(ComponenteLibro, {
      data: datosDe(),
      transport,
      session: sesionConPermisos,
    });
    cambios();

    await component.book.loadMovementPage(2);
    expect(component.book.errorDeCarga()).toBeTruthy();
    expect(component.book.movementsLoading()).toBe(false);

    transport.responder('POST /api/v1/movements/search', paginaCon(['mov-grupo-2'], 42));
    await component.book.reintentarCarga();

    expect(component.book.errorDeCarga()).toBeNull();
    const ids = component.book.movementRows().map((fila) => (fila['raw'] as { id: string }).id);
    expect(ids).toEqual(['mov-grupo-2']);
  });
});

describe('MovementsBookService — cargar más (acumulativo)', () => {
  const idsDe = (component: ComponenteLibro) =>
    component.book.movementRows().map((fila) => (fila['raw'] as { id: string }).id);

  it('la siguiente página se suma a la lista y avanza la página remota', async () => {
    const transport = new TransportFalso().responder('POST /api/v1/movements/search', paginaCon(['mov-1'], 2));
    const { store, component, cambios } = pruebaRender(ComponenteLibro, {
      data: datosDe(),
      transport,
      session: sesionConPermisos,
    });
    cambios();
    await component.book.loadMovementPage(1);
    expect(idsDe(component)).toEqual(['mov-1']);

    transport.responder('POST /api/v1/movements/search', paginaCon(['mov-2'], 2));
    await component.book.cargarMasMovimientos();

    expect(idsDe(component).sort()).toEqual(['mov-1', 'mov-2']);
    expect(store.remoteMovementPage()).toBe(2);
  });

  it('no duplica un movimiento que ya estaba cargado', async () => {
    const transport = new TransportFalso().responder('POST /api/v1/movements/search', paginaCon(['mov-1'], 2));
    const { component, cambios } = pruebaRender(ComponenteLibro, {
      data: datosDe(),
      transport,
      session: sesionConPermisos,
    });
    cambios();
    await component.book.loadMovementPage(1);

    transport.responder('POST /api/v1/movements/search', paginaCon(['mov-1', 'mov-2'], 2));
    await component.book.cargarMasMovimientos();

    expect(idsDe(component).sort()).toEqual(['mov-1', 'mov-2']);
  });

  it('volver a la página 1 reemplaza lo acumulado', async () => {
    const transport = new TransportFalso().responder('POST /api/v1/movements/search', paginaCon(['mov-1'], 2));
    const { component, cambios } = pruebaRender(ComponenteLibro, {
      data: datosDe(),
      transport,
      session: sesionConPermisos,
    });
    cambios();
    await component.book.loadMovementPage(1);
    transport.responder('POST /api/v1/movements/search', paginaCon(['mov-2'], 2));
    await component.book.cargarMasMovimientos();

    transport.responder('POST /api/v1/movements/search', paginaCon(['mov-3'], 2));
    await component.book.loadMovementPage(1);

    expect(idsDe(component)).toEqual(['mov-3']);
  });
});

describe('MovementsBookService - exportacion filtrada', () => {
  it('pide todas las paginas del filtro economico y no modifica la pagina visible', async () => {
    const search = 'POST /api/v1/movements/search';
    const transport = new TransportFalso().responder(search, ({ body }) => {
      const peticion = body as { page: { page: number }; after?: string };
      if (peticion.page.page === 1) {
        const { body: pagina } = paginaCon(['primero'], 2);
        return { body: { ...pagina, hasNext: true, nextCursor: 'cursor-2' } };
      }
      const { body: pagina } = paginaCon(['segundo'], 2);
      return { body: { ...pagina, total: null, page: 2 } };
    });
    const { store, component } = pruebaRender(ComponenteLibro, {
      data: datosDe(),
      transport,
      session: sesionConPermisos,
    });
    component.book.filtroDeVista.set({ tipo: 'ingreso', categoria: null });
    const filas = await component.book.obtenerFilasParaExportar();
    expect(filas.map((fila) => fila.id)).toEqual(['primero', 'segundo']);
    const consultas = transport.peticiones.filter((peticion) => peticion.path === '/api/v1/movements/search');
    expect(consultas.map((peticion) => peticion.body)).toEqual([
      expect.objectContaining({
        filter: expect.objectContaining({ effects: [EconomicEffect.income] }),
        after: undefined,
      }),
      expect.objectContaining({
        filter: expect.objectContaining({ effects: [EconomicEffect.income] }),
        after: 'cursor-2',
      }),
    ]);
    expect(store.remoteMovementPage()).toBe(1);
  });

  it('rechaza una descarga si llegan menos filas que el total del filtro', async () => {
    const transport = new TransportFalso().responder('POST /api/v1/movements/search', paginaCon(['unico'], 2));
    const { component } = pruebaRender(ComponenteLibro, { data: datosDe(), transport, session: sesionConPermisos });
    await expect(component.book.obtenerFilasParaExportar()).rejects.toThrow();
  });
});
