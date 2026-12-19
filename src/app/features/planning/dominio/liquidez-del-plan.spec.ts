import { describe, expect, it } from 'vitest';
import { mesDeCumplimiento, mesMasAjustado, montoRestanteDelMes, proyectarLiquidez } from './liquidez-del-plan';

describe('liquidez del plan', () => {
  it('concilia el saldo inicial, el flujo y una propuesta sin alterar el plan base', () => {
    const meses = proyectarLiquidez(1000, [
      {
        id: '2026-12',
        partidas: [
          { id: 'sueldo', nombre: 'Sueldo', origen: 'recurrente', monto: 2000 },
          { id: 'tarjeta', nombre: 'Tarjeta', origen: 'tarjeta', monto: -300 },
          { id: 'hipoteca', nombre: 'Hipoteca', origen: 'credito', monto: -800 },
        ],
        cambios: [{ id: 'abono', nombre: 'Abono', origen: 'propuesta', monto: -400 }],
      },
      {
        id: '2027-01',
        partidas: [{ id: 'ana', nombre: 'Ana', origen: 'cobro', monto: 450 }],
        cambios: [{ id: 'vacaciones', nombre: 'Vacaciones', origen: 'propuesta', monto: -2100 }],
      },
    ]);
    expect(meses.map(({ flujo, saldo, saldoPropuesto }) => [flujo, saldo, saldoPropuesto])).toEqual([
      [900, 1900, 1500],
      [450, 2350, -150],
    ]);
    expect(mesMasAjustado(meses)?.id).toBe('2027-01');
  });
  it('no vuelve a contar lo registrado o programado en el presupuesto', () => {
    expect(montoRestanteDelMes(500, 300, 150)).toBe(50);
    expect(montoRestanteDelMes(500, 499, 10)).toBe(0);
  });
  it('ubica cuotas vencidas en el mes actual', () => {
    expect(mesDeCumplimiento('2026-11-02', '2026-12-19')).toBe('2026-12');
    expect(mesDeCumplimiento('2027-02-02', '2026-12-19')).toBe('2027-02');
  });
});
