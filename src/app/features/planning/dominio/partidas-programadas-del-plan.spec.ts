import { describe, expect, it } from 'vitest';
import { OBLIGATION_DIRECTION } from '@core/api';
import type { Compromiso } from '@core/compromisos';
import { MovementKind } from '@core/utils/movement-kinds';
import { partidasProgramadasDelPlan } from './partidas-programadas-del-plan';

type Entrada = Parameters<typeof partidasProgramadasDelPlan>[0];
const moneda = 'COP';
const hoy = '2026-12-18';
const base: Entrada = {
  hoy,
  moneda,
  meses: ['2026-12', '2027-01'],
  obligaciones: [],
  compromisos: [],
  recurrentes: [],
  cuentas: [
    { id: 'caja', type: 'cash', currency: moneda },
    { id: 'tarjeta', type: 'credit', currency: moneda },
  ],
  categorias: [{ id: 'mercado', name: 'Mercado' }],
  ocurrencias: [],
};

function cuota(origenId: string, id: string, fecha: string): Compromiso {
  return {
    origenId,
    id,
    fecha,
    tipo: 'cuota-obligacion',
    titulo: id,
    monto: 100,
    moneda,
    cuentaId: null,
    estado: 'pendiente',
  };
}

describe('partidas programadas del plan', () => {
  it('mueve cuotas vencidas a hoy, topa el total al saldo y no supone cobros vencidos', () => {
    const deuda = {
      id: 'deuda',
      status: 1,
      direction: OBLIGATION_DIRECTION.payable,
      totalOutstanding: { amount: '140', currency: moneda },
      interestOutstanding: { amount: '10', currency: moneda },
    };
    const partidas = partidasProgramadasDelPlan({
      ...base,
      obligaciones: [deuda, { ...deuda, id: 'cobro', direction: OBLIGATION_DIRECTION.receivable }],
      compromisos: [
        cuota('deuda', 'vencida', '2026-11-30'),
        cuota('deuda', 'enero', '2027-01-02'),
        cuota('cobro', 'cobro-vencido', '2026-11-30'),
        cuota('cobro', 'cobro-vigente', '2027-01-15'),
      ],
    });
    expect(partidas.get('2026-12')).toMatchObject([
      { id: 'vencida', monto: -100, fecha: hoy, fechaOrigen: '2026-11-30', origen: 'credito' },
    ]);
    expect(partidas.get('2027-01')).toMatchObject([
      { id: 'enero', monto: -50, origen: 'credito' },
      { id: 'cobro-vigente', monto: 100, origen: 'cobro' },
    ]);
  });

  it('omite recurrentes ya registrados, duplicados o cargados a crédito y conserva la categoría', () => {
    const mercado = {
      id: 'recurrente',
      name: 'Mercado ficticio',
      kind: 1,
      isActive: true,
      materializedOccurrences: ['2026-12-20'],
      movementTemplate: MovementKind.expense,
      sourceAccount: 'caja',
      destinationAccount: null,
      target: { category: 'mercado' },
    };
    const gasto = (id: string, occurrence: string) => ({
      recurrence: { id, name: 'Mercado ficticio' },
      occurrence,
      kind: 1,
      amount: { amount: '200', currency: moneda },
    });
    const partidas = partidasProgramadasDelPlan({
      ...base,
      recurrentes: [mercado, { ...mercado, id: 'en-tarjeta', sourceAccount: 'tarjeta' }],
      ocurrencias: [
        gasto('recurrente', '2026-12-20'),
        gasto('recurrente', '2027-01-20'),
        gasto('recurrente', '2027-01-20'),
        gasto('en-tarjeta', '2027-01-19'),
        gasto('recurrente', '2027-02-20'),
      ],
    });
    expect([...partidas.keys()]).toEqual(['2027-01']);
    expect(partidas.get('2027-01')).toMatchObject([
      { id: 'recurrente:2027-01-20', monto: -200, categoria: 'Mercado', origen: 'recurrente', fecha: '2027-01-20' },
    ]);
  });
});
