import { describe, expect, it } from 'vitest';
import { alertasDeVencimiento, cajaPorSemana, probarEstres } from './salud-del-plan';
import { proyectarLiquidez, type PartidaDeLiquidez } from './liquidez-del-plan';

const partidas: PartidaDeLiquidez[] = [
  { id: 'sueldo', nombre: 'Sueldo', origen: 'recurrente', monto: 800000, fecha: '2027-01-15' },
  { id: 'cuota', nombre: 'Crédito', origen: 'credito', monto: -250000, fecha: '2027-01-05' },
  { id: 'cobro', nombre: 'Reembolso', origen: 'cobro', monto: 44000, fecha: '2027-01-25' },
  { id: 'mercado', nombre: 'Mercado', origen: 'presupuesto', monto: -100000 },
];
const meses = proyectarLiquidez(100000, [
  { id: '2027-01', partidas, cambios: [] },
  { id: '2027-02', partidas: [], cambios: [] },
]);

describe('salud del plan por fecha y bajo estrés', () => {
  it('identifica la cuota que falta antes de cobrar aunque el mes cierre positivo', () => {
    expect(meses[0].saldo).toBe(594000);
    expect(alertasDeVencimiento(100000, partidas)).toMatchObject({
      sinFecha: 1,
      vencimientos: [{ id: 'cuota', fecha: '2027-01-05', faltante: 150000, saldoProyectado: -150000 }],
    });
  });
  it('si no hay hora, no da por disponible un ingreso antes del pago del mismo día', () => {
    const coinciden = partidas.slice(0, 2).map((p) => ({ ...p, fecha: '2027-01-05' }));
    expect(alertasDeVencimiento(100000, coinciden).vencimientos[0].faltante).toBe(150000);
  });
  it('simula el cobro tardío una sola vez y no altera el plan base', () => {
    const alternativa = probarEstres(100000, meses, 'cobros', '2027-01', 0, 'Cobro');
    expect(alternativa.map((m) => m.saldoPropuesto)).toEqual([550000, 594000]);
    expect(alternativa.map((m) => m.saldo)).toEqual([594000, 594000]);
  });
  it('separa un menor ingreso de un gasto imprevisto', () => {
    expect(probarEstres(100000, meses, 'ingresos', '2027-01', 10, '')[0].saldoPropuesto).toBe(514000);
    expect(probarEstres(100000, meses, 'imprevisto', '2027-01', 50000, 'Imprevisto')[0].saldoPropuesto).toBe(544000);
  });
  it('agrupa semanas del mes entre lunes y domingo sin inventar gastos sin fecha', () => {
    const filas = cajaPorSemana('2027-01', partidas, 100000, '2027-01-04');
    expect(filas[0]).toMatchObject({ inicio: '2027-01-04', fin: '2027-01-10', salidas: 250000, saldo: -150000 });
    expect(filas[1]).toMatchObject({ inicio: '2027-01-11', fin: '2027-01-17', entradas: 800000, saldo: 650000 });
    expect(filas.at(-1)?.saldo).toBe(694000);
  });
});
