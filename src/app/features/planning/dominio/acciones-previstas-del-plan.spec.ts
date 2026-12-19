import { describe, expect, it } from 'vitest';
import { prepararAccionesDelPlan } from './acciones-previstas-del-plan';

const entrada = { planId: 'simulacion-1', moneda: 'COP', hoy: '2026-12-18' };

describe('Vista previa de acciones del plan', () => {
  it('incluye solo el extra aplicado a obligaciones reales y evaluables, nunca cuotas base', () => {
    const pago = { id: 'ob1', nombre: 'Crédito demo', tipo: 'credito', datosIncompletos: false, abono: 300000 };
    const acciones = prepararAccionesDelPlan({
      ...entrada,
      pagos: [
        { id: '2026-11', propuesta: { detalle: [pago] } },
        {
          id: '2027-02',
          propuesta: {
            detalle: [
              pago,
              { ...pago, id: 'ob2', abono: 0, obligatorio: 800000 } as typeof pago,
              { ...pago, id: 'ob3', tipo: 'hipotetica' },
              { ...pago, id: 'ob4', datosIncompletos: true },
            ],
          },
        },
      ],
    });
    expect(acciones).toMatchObject([{ tipo: 'abono', mes: '2027-02', monto: 300000, destinoId: 'ob1' }]);
  });

  it('separa reservar para la meta de usarla y solo propone constituir el CDT', () => {
    const acciones = prepararAccionesDelPlan({
      ...entrada,
      meta: {
        nombre: 'Cartagena',
        puntos: [
          { id: '2027-03', aporte: 300000, uso: 0 },
          { id: '2027-04', aporte: 0, uso: 4000000 },
        ],
      },
      cdt: {
        nombre: 'CDT',
        puntos: [
          { id: '2027-04', constitucion: 30000 },
          { id: '2027-12', constitucion: 0 },
        ],
      },
    });
    expect(acciones.map((x) => [x.tipo, x.monto])).toEqual([
      ['ahorro', 300000],
      ['compra', 4000000],
      ['inversion', 30000],
    ]);
  });

  it('mantiene la clave si cambia el monto de la misma acción de un plan', () => {
    const accion = (aporte: number, planId = entrada.planId) =>
      prepararAccionesDelPlan({
        ...entrada,
        planId,
        meta: { nombre: 'Cartagena', puntos: [{ id: '2027-03', aporte, uso: 0 }] },
      })[0]?.clave;
    expect(accion(100)).toBe(accion(200));
    expect(accion(100)).not.toBe(accion(100, 'otro-plan'));
  });
});
