import { describe, expect, it } from 'vitest';
import en from '@core/i18n/en';
import es from '@core/i18n/es';
import fr from '@core/i18n/fr';
import pt from '@core/i18n/pt';
import type { SeleccionDePeriodo } from '@ui/selector-periodo/periodo';
import { movimiento, montarMovimientos } from './montaje-de-prueba';
import { columnasOcultasConDetalle, movementsKpiHintKey, type MovementsKpi } from './movimientos-fachada';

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

  it('elegir un mes carga ese periodo en el store y no filtra por fecha', async () => {
    const { fachada, store } = await montarMovimientos('expandido', movimientos);
    fachada.elegirSeleccion(mes('2026-09-01', '2026-09-30'));
    expect(store.period()).toBe('2026-09');
    expect(fachada.rangoDeFechas()).toBeNull();
  });

  it('elegir un día filtra en la fachada por esa fecha y pide el mes al store', async () => {
    const { fachada, store } = await montarMovimientos('expandido', movimientos);
    fachada.elegirSeleccion({ granularidad: 'dia', desde: '2026-09-02', hasta: '2026-09-02' });
    expect(store.period()).toBe('2026-09');
    expect(ids(fachada)).toEqual(['a']);
  });

  it('elegir una semana que cruza de mes pide el año y filtra los siete días', async () => {
    const { fachada, store } = await montarMovimientos('expandido', movimientos);
    fachada.elegirSeleccion({ granularidad: 'semana', desde: '2026-08-31', hasta: '2026-09-06' });
    expect(store.period()).toBe('2026');
    expect(ids(fachada).sort()).toEqual(['a', 'b', 'd']);
    expect(fachada.ingresosMostrados()).toBe(5000);
    expect(fachada.gastosMostrados()).toBe(2000);
  });

  it('un rango libre dentro del mes filtra por fecha incluyendo extremos', async () => {
    const { fachada } = await montarMovimientos('expandido', movimientos);
    fachada.elegirSeleccion({ granularidad: 'rango', desde: '2026-09-03', hasta: '2026-09-15' });
    expect(ids(fachada).sort()).toEqual(['b', 'c']);
  });

  it('volver a un mes quita el filtro por fecha', async () => {
    const { fachada } = await montarMovimientos('expandido', movimientos);
    fachada.elegirSeleccion({ granularidad: 'dia', desde: '2026-09-02', hasta: '2026-09-02' });
    fachada.elegirSeleccion(mes('2026-09-01', '2026-09-30'));
    expect(fachada.rangoDeFechas()).toBeNull();
    expect(ids(fachada)).toEqual(expect.arrayContaining(['a', 'b', 'c']));
  });

  it('un cambio externo del periodo del store (URL) actualiza la selección', async () => {
    const { fachada, store, cambios, estable } = await montarMovimientos('expandido', movimientos);
    store.period.set('2025-03');
    cambios();
    await estable();
    expect(fachada.seleccion()).toMatchObject({ granularidad: 'mes', desde: '2025-03-01' });
    expect(fachada.rangoDeFechas()).toBeNull();
  });

  it('el periodo todo no recorta por fecha', async () => {
    const { fachada, store, cambios, estable } = await montarMovimientos('expandido', movimientos);
    store.period.set('all');
    cambios();
    await estable();
    expect(fachada.rangoDeFechas()).toBeNull();
    expect(ids(fachada)).toHaveLength(4);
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
