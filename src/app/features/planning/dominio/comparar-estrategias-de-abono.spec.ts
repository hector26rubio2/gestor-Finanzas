import { describe, expect, it } from 'vitest';
import { CARD_BUCKET } from '@core/api';
import type { Deuda } from '@shared/proyecciones';
import { compararEstrategiasDeAbono } from './comparar-estrategias-de-abono';

const deudas: Deuda[] = [
  { id: 'cara', nombre: 'Crédito', tipo: 'credito', saldo: 800000, tasaMensual: 4, cuotas: 12 },
  { id: 'pequena', nombre: 'Visa', tipo: 'tarjeta', saldo: 300000, tasaMensual: 1, cuotas: 12 },
];

describe('comparación del mismo abono entre estrategias', () => {
  it('cambia el destino y el interés, sin gastar más en el primer mes', () => {
    const [tasa, saldo, mixto] = compararEstrategiasDeAbono(deudas, Array(12).fill(500000), 50000, 50);
    expect(tasa.primerosDestinos).toEqual(['Crédito']);
    expect(saldo.primerosDestinos).toEqual(['Visa']);
    expect(mixto.primerosDestinos).toEqual(['Crédito', 'Visa']);
    expect(tasa.interes).toBeLessThan(saldo.interes);
    expect([tasa, saldo, mixto].map((e) => e.liquidez[0])).toEqual([450000, 450000, 450000]);
  });
  it('muestra la falta de liquidez y no modifica el escenario base', () => {
    const caja = Array(12).fill(10000);
    expect(compararEstrategiasDeAbono(deudas, caja, 50000, 50).every((e) => e.piso < 0)).toBe(true);
    expect(caja[0]).toBe(10000);
    expect(compararEstrategiasDeAbono(deudas, caja, 0, 50)).toEqual([]);
  });
  it('no simula abono en un mes sin sobrante y reanuda cuando vuelve a haberlo', () => {
    const [tasa] = compararEstrategiasDeAbono(deudas, [500000, 500000, 500000], [0, 50000, 0], 50);
    expect(tasa.liquidez[0]).toBe(500000);
    expect(tasa.liquidez[1]).toBe(450000);
    expect(tasa.primerosDestinos).toEqual([]);
  });

  it('usa el mínimo, interés y saldo por compra cuando la tarjeta está conciliada', () => {
    const crédito: Deuda = { id: 'tarjeta:x', nombre: 'Visa', tipo: 'tarjeta', saldo: 300, tasaMensual: 1, cuotas: 3 };
    const [fila] = compararEstrategiasDeAbono(
      [crédito],
      [500, 600, 700],
      [100, 0, 0],
      50,
      ['2027-01', '2027-02', '2027-03'],
      [
        {
          id: 'x',
          nombre: 'Visa',
          moneda: 'COP',
          primerMes: '2027-01',
          tasa: 12.6825,
          manejo: 10,
          prioridad: [],
          compras: [
            {
              id: 'compra',
              fecha: '2026-12-01',
              descripcion: 'Compra',
              concepto: CARD_BUCKET.deferredInstallmentPurchases,
              pendiente: 300,
              cuotaDelMes: 100,
              cuotaActual: 1,
              cuotas: 3,
            },
          ],
        },
      ],
    );
    expect(fila.detalle[0].extractos[0]).toMatchObject({ minimo: 113, aplicado: 100, saldo: 100 });
    expect(fila.detalle[0].extractos[1]).toMatchObject({ minimo: 111, intereses: 1 });
    expect(fila.liquidez[0]).toBe(400);
    expect(fila.ahorro).toBe(2);
    expect(fila.saldoPorMes).toEqual([100, 0, 0]);
  });
});
