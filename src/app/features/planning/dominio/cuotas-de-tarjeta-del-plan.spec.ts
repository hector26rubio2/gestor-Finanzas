import { describe, expect, it } from 'vitest';
import { CARD_BUCKET } from '@core/api';
import type { CompraPendiente } from '@shared/tarjetas';
import { cuotasDeComprasVigentes } from './cuotas-de-tarjeta-del-plan';

const compra: CompraPendiente = {
  id: 'a',
  fecha: '2026-12-01',
  descripcion: 'Compra',
  concepto: CARD_BUCKET.zeroRatePurchases,
  cuotaActual: 1,
  cuotas: 3,
  cuotaDelMes: 100,
  pendiente: 300,
};

describe('cuotas vigentes de una tarjeta', () => {
  it('libera cada compra cuando termina, incluso con distintos plazos en la misma tarjeta', () => {
    expect(cuotasDeComprasVigentes([compra, { ...compra, id: 'b', cuotaDelMes: 60, pendiente: 60 }], 24, 4)).toEqual([
      160, 100, 100, 0,
    ]);
  });
  it('usa la tasa preferencial de la compra y baja el interés al bajar el capital', () => {
    const [primero, segundo, ultimo, despues] = cuotasDeComprasVigentes([{ ...compra, tasaAnual: 12.6825 }], 24, 4);
    expect([primero, segundo, ultimo, despues]).toEqual([103, 102, 101, 0]);
  });
});
