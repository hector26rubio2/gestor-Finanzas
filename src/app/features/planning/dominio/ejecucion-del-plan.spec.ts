import { describe, expect, it } from 'vitest';
import {
  estadoDeAccion,
  incorporarAccionesDelPlan,
  reflejarMovimientoConfirmado,
  type AccionPrevistaDelPlan,
} from './ejecucion-del-plan';

const abono: AccionPrevistaDelPlan = {
  clave: 'marzo',
  tipo: 'abono',
  mes: '2027-03',
  monto: 500000,
  moneda: 'COP',
  nombre: 'Visa demo',
};
const evidencia = { movimientoId: 'm1', fecha: '2027-03-05', monto: 450000, moneda: 'COP' };

describe('Ejecución del plan', () => {
  it('crea pendientes, deduplica al reintentar y no cambia las previsiones originales', () => {
    const historial = incorporarAccionesDelPlan([], [abono, abono], '2026-12-18');
    expect(historial).toHaveLength(1);
    expect(historial[0]?.evidencia).toBeUndefined();
    expect(incorporarAccionesDelPlan(historial, [{ ...abono, monto: 600000 }], '2026-12-18')).toBe(historial);
  });

  it('no acepta acciones en un mes pasado ni importes inválidos', () => {
    expect(incorporarAccionesDelPlan([], [abono], '2027-04-01')).toEqual([]);
    expect(
      incorporarAccionesDelPlan(
        [],
        [
          { ...abono, monto: -1 },
          { ...abono, mes: '2027-13' },
        ],
        '2026-12-18',
      ),
    ).toEqual([]);
  });

  it('deja todo el mes disponible y marca vencido al pasar al siguiente', () => {
    expect(estadoDeAccion(abono, '2027-03-31')).toBe('pendiente');
    expect(estadoDeAccion(abono, '2027-04-01')).toBe('vencida');
  });

  it('distingue el importe real y no reutiliza el mismo movimiento en dos acciones', () => {
    const otro = { ...abono, clave: 'abril', mes: '2027-04' };
    const historial = incorporarAccionesDelPlan([], [abono, otro], '2026-12-18');
    const actualizado = reflejarMovimientoConfirmado(historial, 'marzo', evidencia);
    expect(actualizado[0]).toMatchObject({ monto: 500000, evidencia: { monto: 450000 } });
    expect(estadoDeAccion(actualizado[0]!, '2027-04-01')).toBe('cumplida');
    expect(reflejarMovimientoConfirmado(actualizado, 'abril', evidencia)).toBe(actualizado);
    expect(reflejarMovimientoConfirmado(actualizado, 'marzo', { ...evidencia, movimientoId: 'm2' })).toBe(actualizado);
  });

  it('no confirma canceladas, otra moneda ni una fecha imposible', () => {
    const historial = incorporarAccionesDelPlan([], [abono], '2026-12-18');
    expect(reflejarMovimientoConfirmado(historial, 'marzo', { ...evidencia, moneda: 'USD' })).toBe(historial);
    expect(reflejarMovimientoConfirmado(historial, 'marzo', { ...evidencia, fecha: '2027-02-30' })).toBe(historial);
    const canceladas = historial.map((x) => ({ ...x, cancelada: true }));
    expect(reflejarMovimientoConfirmado(canceladas, 'marzo', evidencia)).toBe(canceladas);
    expect(estadoDeAccion(canceladas[0]!, '2027-04-01')).toBe('cancelada');
  });
});
