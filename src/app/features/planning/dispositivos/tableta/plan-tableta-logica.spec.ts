import { describe, expect, it } from 'vitest';
import { SECCIONES_DEL_PLAN, circunferenciaDelAnillo, trazoDelAnillo } from './plan-tableta-logica';

describe('secciones del plan en tableta', () => {
  it('ofrece presupuestos, metas, simulador y escenarios en ese orden', () => {
    expect(SECCIONES_DEL_PLAN.map((seccion) => seccion.valor)).toEqual([
      'presupuestos',
      'metas',
      'simulador',
      'escenarios',
    ]);
  });
});

describe('anillo de progreso', () => {
  it('la circunferencia sale del radio', () => {
    expect(circunferenciaDelAnillo(40)).toBeCloseTo(251.33, 1);
  });

  it('el trazo llena la proporción del porcentaje', () => {
    expect(trazoDelAnillo(50, 40)).toBeCloseTo(125.66, 1);
  });

  it('el porcentaje se limita entre 0 y 100', () => {
    expect(trazoDelAnillo(180, 40)).toBeCloseTo(251.33, 1);
    expect(trazoDelAnillo(-10, 40)).toBe(0);
  });
});
