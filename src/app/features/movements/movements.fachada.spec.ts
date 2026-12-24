import { TestBed } from '@angular/core/testing';
import { todayIso } from '@core/utils/dates';
import { describe, expect, it } from 'vitest';
import en from '@core/i18n/en';
import es from '@core/i18n/es';
import fr from '@core/i18n/fr';
import pt from '@core/i18n/pt';
import type { SeleccionDePeriodo } from '@ui/selector-periodo/periodo';
import { movimiento, montarMovimientos } from '../../testing/montaje-de-movimientos';
import {
  columnasConOcultasPorDefecto,
  columnasOcultasConDetalle,
  movementsKpiHintKey,
  type MovementsKpi,
} from './movements.fachada';

describe('pistas de los KPI de movimientos', () => {
  it('en modo API la pista dice que el dato es de la página cargada', () => {
    const kpis: MovementsKpi[] = ['income', 'expense', 'records', 'recurring', 'installments', 'topCategory'];
    for (const kpi of kpis) {
      expect(movementsKpiHintKey(kpi)).toBe(`movements.kpi.page.${kpi}.hint`);
    }
  });

  it('cada pista que puede mostrar la pestaña existe en los cuatro idiomas', () => {
    const claves = [
      'movements.kpi.selectionHint',
      'movements.kpi.records.hint',
      'movements.kpi.recurring.hint',
      'movements.kpi.installments.hint',
      'movements.kpi.topCategory.hint',
      'movements.kpi.page.income.hint',
      'movements.kpi.page.expense.hint',
      'movements.kpi.page.records.hint',
      'movements.kpi.page.recurring.hint',
      'movements.kpi.page.installments.hint',
      'movements.kpi.page.topCategory.hint',
    ];
    const catalogos: Record<string, string>[] = [es, en, fr, pt];
    for (const catalogo of catalogos) {
      for (const clave of claves) expect(catalogo[clave], `falta ${clave}`).toBeTruthy();
    }
  });
});

describe('columnas de movimientos con el detalle acoplado', () => {
  const columnas = [
    { key: 'date', label: 'Fecha' },
    { key: 'account', label: 'Cuenta' },
    { key: 'currency', label: 'Moneda', prioridad: 2 as const },
  ];

  it('sin detalle acoplado no oculta ninguna', () => {
    expect(columnasOcultasConDetalle(columnas, false, 'expandido')).toEqual([]);
  });

  it('acoplado en tableta oculta la cuenta, que el detalle ya muestra', () => {
    expect(columnasOcultasConDetalle(columnas, true, 'amplio')).toEqual(['account']);
  });

  it('acoplado en escritorio oculta además las secundarias para que la tabla quepa', () => {
    expect(columnasOcultasConDetalle(columnas, true, 'expandido')).toEqual(['account', 'currency']);
    expect(columnasOcultasConDetalle(columnas, true, 'ultra')).toEqual(['account', 'currency']);
  });
});

describe('periodo y filtros de la fachada', () => {
  const movimientos = [
    movimiento('a', { date: '2026-09-02' }),
    movimiento('b', { date: '2026-09-03', kind: 'income', amount: 5000, category: 'Sueldo' }),
    movimiento('c', { date: '2026-09-15' }),
    movimiento('d', { date: '2026-08-31' }),
  ];
  const mes = (desde: string, hasta: string): SeleccionDePeriodo => ({ granularidad: 'mes', desde, hasta });
  const ids = (fachada: { filasVisibles: () => { id: string }[] }) => fachada.filasVisibles().map((fila) => fila.id);

  const rangoPedido = (transport: { peticiones: { body?: unknown }[] }) => {
    const busquedas = transport.peticiones.filter((peticion) => peticion.body && 'filter' in (peticion.body as object));
    const ultima = busquedas.at(-1)?.body as { filter: { range?: { start: string; end: string } } } | undefined;
    return ultima?.filter.range;
  };

  it('«Abrir en Movimientos» deja abierto el movimiento pedido', async () => {
    const id = '11111111-2222-4333-8444-555555555555';
    const abrir = async (tamano: 'expandido' | 'medio') => {
      TestBed.resetTestingModule();
      const { store, fachada } = await montarMovimientos(tamano, [movimiento(id, { date: todayIso() })], false, {
        movimiento: id,
      });
      return { inspector: store.inspector()?.id ?? null, elegido: fachada.movimientoElegido()?.id ?? null };
    };
    expect(await abrir('expandido')).toMatchObject({ inspector: id });
    expect(await abrir('medio')).toEqual({ inspector: null, elegido: id });
  });

  it('elegir un mes carga ese periodo en el store y pide ese mes al servidor', async () => {
    const { fachada, store, transport, estable } = await montarMovimientos('expandido', movimientos);
    fachada.elegirSeleccion(mes('2026-09-01', '2026-09-30'));
    await estable();
    expect(store.period()).toBe('2026-09');
    expect(rangoPedido(transport)).toEqual({ start: '2026-09-01', end: '2026-09-30' });
  });

  it('elegir un día viaja como rango de ese día y el servidor decide qué devolver', async () => {
    const { fachada, store, transport, estable } = await montarMovimientos('expandido', movimientos);
    fachada.elegirSeleccion({ granularidad: 'dia', desde: '2026-09-02', hasta: '2026-09-02' });
    await estable();
    expect(store.period()).toBe('2026-09-02..2026-09-02');
    expect(rangoPedido(transport)).toEqual({ start: '2026-09-02', end: '2026-09-02' });
  });

  it('elegir una semana que cruza de mes pide exactamente los siete días', async () => {
    const { fachada, store, transport, estable } = await montarMovimientos('expandido', movimientos);
    fachada.elegirSeleccion({ granularidad: 'semana', desde: '2026-08-31', hasta: '2026-09-06' });
    await estable();
    expect(store.period()).toBe('2026-08-31..2026-09-06');
    expect(rangoPedido(transport)).toEqual({ start: '2026-08-31', end: '2026-09-06' });
  });

  it('un rango libre se pide al servidor incluyendo extremos', async () => {
    const { fachada, transport, estable } = await montarMovimientos('expandido', movimientos);
    fachada.elegirSeleccion({ granularidad: 'rango', desde: '2026-09-03', hasta: '2026-09-15' });
    await estable();
    expect(rangoPedido(transport)).toEqual({ start: '2026-09-03', end: '2026-09-15' });
  });

  it('volver a un mes pide el mes completo', async () => {
    const { fachada, transport, estable } = await montarMovimientos('expandido', movimientos);
    fachada.elegirSeleccion({ granularidad: 'dia', desde: '2026-09-02', hasta: '2026-09-02' });
    fachada.elegirSeleccion(mes('2026-09-01', '2026-09-30'));
    await estable();
    expect(rangoPedido(transport)).toEqual({ start: '2026-09-01', end: '2026-09-30' });
  });

  it('un cambio externo del periodo del store (URL) actualiza la selección', async () => {
    const { fachada, store, cambios, estable } = await montarMovimientos('expandido', movimientos);
    store.period.set('2025-03');
    cambios();
    await estable();
    expect(fachada.seleccion()).toMatchObject({ granularidad: 'mes', desde: '2025-03-01' });
  });

  it('un rango en la URL actualiza la selección y conserva su granularidad', async () => {
    const { fachada, store, cambios, estable } = await montarMovimientos('expandido', movimientos);
    store.period.set('2026-08-31..2026-09-06');
    cambios();
    await estable();
    expect(fachada.seleccion()).toEqual({ granularidad: 'semana', desde: '2026-08-31', hasta: '2026-09-06' });
  });

  it('el periodo todo no envía rango y se marca como sin periodo', async () => {
    const { fachada, store, transport, cambios, estable } = await montarMovimientos('expandido', movimientos);
    fachada.elegirSeleccion(mes('2026-09-01', '2026-09-30'));
    store.period.set('all');
    cambios();
    await estable();
    fachada.loadMovementPage(1);
    await estable();
    expect(fachada.sinPeriodo()).toBe(true);
    expect(rangoPedido(transport)).toBeUndefined();
  });

  it('el filtro de tipo deja solo ingresos o gastos', async () => {
    const { fachada } = await montarMovimientos('expandido', movimientos);
    fachada.elegirTipo('ingreso');
    expect(ids(fachada)).toEqual(['b']);
    fachada.elegirTipo('gasto');
    expect(ids(fachada).sort()).toEqual(['a', 'c', 'd']);
    fachada.limpiarFiltros();
    expect(ids(fachada)).toHaveLength(4);
  });
});

describe('columnas visibles por defecto en escritorio', () => {
  const columnas = [{ key: 'date' }, { key: 'account' }, { key: 'product' }, { key: 'effect' }, { key: 'financing' }];

  it('en escritorio oculta producto, efecto y financiación sin quitarlas de la lista', () => {
    const resultado = columnasConOcultasPorDefecto(columnas, 'expandido');
    expect(resultado.map((c) => c.key)).toEqual(['date', 'account', 'product', 'effect', 'financing']);
    expect(resultado.filter((c) => (c as { hidden?: boolean }).hidden).map((c) => c.key)).toEqual([
      'product',
      'effect',
      'financing',
    ]);
  });

  it('fuera de escritorio las deja como vienen', () => {
    expect(columnasConOcultasPorDefecto(columnas, 'compacto')).toEqual(columnas);
  });
});
