import { describe, expect, it } from 'vitest';
import type { Movement } from '@core/state';
import { conciliarFoto, estadoConCierreAutomatico, fotoDelPlan, leerFotos } from './historial-del-plan';
import { proyectarLiquidez } from './liquidez-del-plan';

describe('historial sin reescribir lo planeado', () => {
  const proyeccion = proyectarLiquidez(
    1000,
    ['2026-12', '2027-01', '2027-02'].map((id) => ({
      id,
      partidas: [],
      cambios: [{ id, nombre: 'Ahorro esperado', origen: 'propuesta' as const, monto: 500 }],
    })),
  );
  const foto = fotoDelPlan('uno', 'Base original', '2026-12-20', 'COP', proyeccion);
  const renta = {
    id: 'renta',
    accountId: 'caja',
    date: '2027-01-06',
    amount: -200,
    kind: 'expense',
    status: 'confirmed',
  } as Movement;
  const ingresos = { ...renta, id: 'sueldo', amount: 630, kind: 'income' } as Movement;
  it('omite el mes parcial del registro, deduplica y conserva la diferencia de un mes cerrado', () => {
    expect(foto.meses.map((m) => m.mes)).toEqual(['2027-01', '2027-02']);
    expect(
      conciliarFoto(
        foto,
        [renta, ingresos, ingresos],
        new Set(['caja']),
        { start: '2027-01-01', end: '2027-02-14' },
        true,
        '2027-02-14',
      ),
    ).toEqual([
      { mes: '2027-01', previsto: 500, real: 430, diferencia: -70 },
      { mes: '2027-02', previsto: 500, real: null, diferencia: null },
    ]);
  });
  it('no trata un periodo incompleto como cero', () => {
    expect(
      conciliarFoto(foto, [], new Set(['caja']), { start: '2027-01-02', end: '2027-02-14' }, true, '2027-02-14')[0]
        .real,
    ).toBeNull();
  });
  it('no reemplaza previsiones existentes y no captura un mes parcial', () => {
    const original = estadoConCierreAutomatico('{"version":1}', '2026-12-20', 'COP', proyeccion, 'Original');
    const editado = proyeccion.map((m) => ({ ...m, flujoPropuesto: 800 }));
    expect(estadoConCierreAutomatico(original, '2026-12-21', 'COP', editado, 'Otro')).toBe(original);
    const nuevo = estadoConCierreAutomatico(
      original,
      '2027-01-02',
      'COP',
      [...editado, { ...editado[0], id: '2027-03' }],
      'Enero',
    );
    const fotos = leerFotos(JSON.parse(nuevo).fotosDelPlan);
    expect(fotos[0].meses).toEqual([{ mes: '2027-03', previsto: 800 }]);
    expect(fotos[1].meses).toEqual([
      { mes: '2027-01', previsto: 500 },
      { mes: '2027-02', previsto: 500 },
    ]);
  });
});
