import { describe, expect, it } from 'vitest';
import { SECCIONES_DEL_PLAN } from './plan-tableta-logica';

describe('secciones del plan', () => {
  it('ofrece presupuestos, metas, simulador y escenarios en ese orden', () => {
    expect(SECCIONES_DEL_PLAN.map((seccion) => seccion.valor)).toEqual([
      'presupuestos',
      'metas',
      'simulador',
      'escenarios',
    ]);
  });
});
