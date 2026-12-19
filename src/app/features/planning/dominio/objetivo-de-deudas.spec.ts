import { describe, expect, it } from 'vitest';
import { planDeAbonos, proyectar, type Deuda, type Flujo } from '@shared/proyecciones';
import { abonoParaFecha, plazoDelObjetivo } from './objetivo-de-deudas';

const flujo: Flujo = { ingresoMensual: 0, gastoMensual: 0, recorteDeGasto: 0, metaDeAhorro: 0 };
const deudas: Deuda[] = [
  { id: 'cara', nombre: 'Tarjeta cara', tipo: 'tarjeta', saldo: 1_800_000, tasaMensual: 2.4, cuotas: 6 },
  { id: 'menor', nombre: 'Tarjeta menor', tipo: 'tarjeta', saldo: 700_000, tasaMensual: 0, cuotas: 6 },
];
describe('Objetivo de deudas por fecha', () => {
  it('cuenta inclusive el mes actual y rechaza fechas vencidas o fuera del horizonte', () => {
    expect(plazoDelObjetivo('2026-12-18', '2026-12-31')).toBe(1);
    expect(plazoDelObjetivo('2026-12-18', '2027-02-03')).toBe(3);
    expect(plazoDelObjetivo('2026-12-18', '2026-12-17')).toBeNull();
    expect(plazoDelObjetivo('2026-12-18', '2057-01-01')).toBeNull();
  });

  it.each(['tasa', 'saldo'] as const)('propone un abono que cumple el plazo con prioridad %s', (orden) => {
    const meses = 3;
    const abono = abonoParaFecha(deudas, meses, orden, []);
    expect(abono).toBeGreaterThan(0);
    const simular = (valor: number) =>
      proyectar(deudas, planDeAbonos(deudas, flujo, meses, valor, orden), flujo, meses);
    expect(simular(abono!).mesSinDeudas).not.toBeNull();
    expect(simular(abono! - 1).mesSinDeudas).toBeNull();
    expect(simular(1_000).mesSinDeudas).toBeNull();
  });

  it('no inventa un abono cuando la deuda ya se paga a tiempo o todavía no ha empezado', () => {
    expect(abonoParaFecha(deudas, 6, 'tasa', [])).toBe(0);
    expect(abonoParaFecha([{ ...deudas[0], desdeMes: 4 }], 3, 'tasa', [])).toBeNull();
  });
});
