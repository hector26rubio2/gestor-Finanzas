import { describe, expect, it } from 'vitest';
import { distribuirBolsaMensual, type MetaDeReparto } from './bolsa-mensual';

const vacaciones: MetaDeReparto = {
  id: 'v',
  destino: 'vacaciones',
  objetivo: 200000,
  aporte: 200000,
  mesDeUso: '2027-02',
};
const opciones = { colchon: 100000, topeAbono: 200000, metas: [vacaciones] };
const base = [
  { id: '2027-01', flujo: 400000 },
  { id: '2027-02', flujo: 0 },
];

describe('una sola bolsa de sobrante mensual', () => {
  it('compara prioridad de deuda y meta sin contar dos veces el dinero', () => {
    const [deuda] = distribuirBolsaMensual(0, base, { ...opciones, deudaPrimero: true });
    const [meta] = distribuirBolsaMensual(0, base, { ...opciones, deudaPrimero: false });
    expect(deuda).toMatchObject({ abono: 200000, caja: 200000, reservado: 100000, noAsignado: 0 });
    expect(deuda.aportes[0].faltante).toBe(100000);
    expect(meta).toMatchObject({
      abono: 100000,
      caja: 300000,
      reservado: 200000,
      noAsignado: 0,
      faltanteAbono: 100000,
    });
  });
  it('el ahorro no reaparece como sobrante y su uso sale de caja una sola vez', () => {
    const [primero, segundo] = distribuirBolsaMensual(0, base, { ...opciones, deudaPrimero: false });
    expect(segundo).toMatchObject({
      sobrante: 0,
      abono: 0,
      reservado: 0,
      caja: primero.caja - 200000,
      usos: [{ monto: 200000 }],
    });
  });
  it('no ofrece abonos si no alcanzan las obligaciones y limita un extra al origen', () => {
    expect(
      distribuirBolsaMensual(0, [{ id: '2027-01', flujo: -70000 }], { ...opciones, deudaPrimero: true })[0],
    ).toMatchObject({ faltanteObligaciones: 70000, abono: 0 });
    expect(
      distribuirBolsaMensual(500000, [{ id: '2027-01', flujo: 0 }], {
        ...opciones,
        deudaPrimero: true,
        extraordinario: { mes: '2027-01', monto: 90000, disponibleEnOrigen: 40000 },
      })[0],
    ).toMatchObject({ extraordinario: 40000, faltanteExtraordinario: 50000, caja: 460000, abono: 0 });
  });
});
