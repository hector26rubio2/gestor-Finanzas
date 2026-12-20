import { describe, expect, it } from 'vitest';
import { proyectarEscenario } from './escenario-estadistico';

const supuestos = {
  saldoInicial: 500,
  ingresosMensuales: 1000,
  gastosMensuales: 500,
  meses: 3,
  deudaInicial: 600,
  plazoDeuda: 2,
  tasaBase: 0,
  tasaAlta: 2,
  abonoExtra: 300,
};

describe('escenario de caja de Inicio', () => {
  it('compara tasa base, tasa mayor y abono posterior a la primera cuota sin duplicar caja', () => {
    const resultado = proyectarEscenario(supuestos);
    expect(resultado[0]).toEqual({ mes: 0, central: 500, conAbono: 500, tasaMayor: 500 });
    expect(resultado[1].central).toBe(700);
    expect(resultado[1].conAbono).toBe(400);
    expect(resultado[1].tasaMayor).toBeCloseTo(690.97, 1);
    expect(resultado[2].central).toBe(900);
    expect(resultado[2].conAbono).toBe(900);
    expect(resultado[3].tasaMayor).toBeCloseTo(1381.94, 1);
  });

  it('capa el abono al capital pendiente, conserva la cuota y ahorra intereses sin inflar caja inicial', () => {
    const resultado = proyectarEscenario({ ...supuestos, tasaBase: 2, abonoExtra: 600 });
    expect(resultado[0].central).toBe(resultado[0].conAbono);
    expect(resultado[1].conAbono).toBeCloseTo(388);
    expect(resultado[2].conAbono).toBeCloseTo(888);
    expect(resultado[2].conAbono).toBeGreaterThan(resultado[2].central);
  });

  it('mantiene saldo negativo explícito y rechaza incongruencias en los supuestos', () => {
    const sinDeuda = {
      ...supuestos,
      saldoInicial: -20,
      ingresosMensuales: 0,
      gastosMensuales: 0,
      deudaInicial: 0,
      abonoExtra: 0,
    };
    expect(proyectarEscenario(sinDeuda)[1]).toEqual({ mes: 1, central: -20, conAbono: -20, tasaMayor: -20 });
    for (const cambio of [
      { meses: 13 },
      { meses: 1.5 },
      { tasaAlta: 101 },
      { tasaBase: 10, tasaAlta: 2 },
      { gastosMensuales: -1 },
      { abonoExtra: 601 },
      { plazoDeuda: 0 },
      { ingresosMensuales: NaN },
      { ingresosMensuales: Number.MAX_VALUE },
    ])
      expect(proyectarEscenario({ ...supuestos, ...cambio })).toEqual([]);
  });
});
