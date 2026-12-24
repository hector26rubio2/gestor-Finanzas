import type { ApiAccionDelPlan } from '@features/planning/componentes/ejecucion-del-plan.api';
import { describe, expect, it } from 'vitest';
import { objetivoDelPendiente, pendientesDelPlan } from './pendientes-del-plan';

const accion = (id: string, month: string, extra: Partial<ApiAccionDelPlan> = {}): ApiAccionDelPlan => ({
  id,
  planId: 'plan-borrado',
  key: id,
  type: 'compra',
  month,
  name: id,
  amount: 1000,
  currency: 'COP',
  ...extra,
});

describe('pendientes publicados por un plan', () => {
  const acciones = {
    'plan.compras': [
      accion('vencida', '2026-11-01'),
      accion('actual', '2026-12-01'),
      accion('hecha', '2026-12-01', { confirmedAt: '2026-12-02T00:00:00Z' }),
      accion('lejana', '2027-03-01'),
    ],
    'plan.deudas': [accion('abono', '2027-01-01', { type: 'abono', targetId: 'visa' })],
  };

  it('lista todos los no confirmados por mes, incluso lejanos o de un plan borrado', () => {
    expect(
      pendientesDelPlan(acciones, '2026-12-23').map(({ origenId, fecha, estado, cuentaId }) => ({
        origenId,
        fecha,
        estado,
        cuentaId,
      })),
    ).toEqual([
      { origenId: 'vencida', fecha: '2026-11-01', estado: 'vencido', cuentaId: null },
      { origenId: 'actual', fecha: '2026-12-01', estado: 'pendiente', cuentaId: null },
      { origenId: 'lejana', fecha: '2027-03-01', estado: 'programado', cuentaId: null },
      { origenId: 'abono', fecha: '2027-01-01', estado: 'programado', cuentaId: 'visa' },
    ]);
  });

  it('encuentra el seguimiento donde se resuelve cada pendiente', () => {
    expect(objetivoDelPendiente(acciones, 'abono')).toBe('plan.deudas');
    expect(objetivoDelPendiente(acciones, 'otro')).toBeNull();
  });
});
