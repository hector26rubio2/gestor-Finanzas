import { describe, expect, it } from 'vitest';
import { CARD_BUCKET } from '@core/api';
import type { CompraPendiente } from '@shared/tarjetas';
import { simularAbonoEnMoneda, simularExtractosDeTarjeta } from './simular-extractos-de-tarjeta';

const compra = (id: string, concepto: CompraPendiente['concepto'], fecha: string): CompraPendiente => ({
  id,
  concepto,
  descripcion: id,
  fecha,
  pendiente: 300,
  cuotas: 3,
  cuotaActual: 1,
  cuotaDelMes: 100,
});
const tarjeta = {
  id: '1',
  nombre: 'Crédito',
  moneda: 'COP',
  primerMes: '2027-01',
  manejo: 10,
  tasa: 12.6825,
  compras: [
    compra('antigua', CARD_BUCKET.zeroRatePurchases, '2026-11-01'),
    compra('nueva', CARD_BUCKET.deferredInstallmentPurchases, '2026-12-11'),
  ],
};

describe('extractos y abonos extra por tarjeta', () => {
  it('cubre primero el estimado, respeta prioridad, y reduce el interés siguiente', () => {
    const prioridad = [CARD_BUCKET.deferredInstallmentPurchases, CARD_BUCKET.zeroRatePurchases];
    const [primero, segundo] = simularExtractosDeTarjeta({ ...tarjeta, prioridad }, [200, 0]);
    expect(primero).toMatchObject({ capital: 200, intereses: 3, manejo: 10, minimo: 213, aplicado: 200, saldo: 200 });
    expect(primero.reparto[0].concepto).toBe(CARD_BUCKET.deferredInstallmentPurchases);
    expect(segundo).toMatchObject({ intereses: 0, minimo: 110 });
  });
  it('cuando se desactiva la prioridad aplica el abono por antigüedad', () => {
    const [primero, segundo] = simularExtractosDeTarjeta({ ...tarjeta, prioridad: [] }, [200, 0]);
    expect(primero.reparto[0].concepto).toBe(CARD_BUCKET.zeroRatePurchases);
    expect(segundo.intereses).toBe(2);
  });
  it('marca tasas ausentes en vez de tratarlas como cero conocido', () => {
    expect(simularExtractosDeTarjeta({ ...tarjeta, tasa: undefined, prioridad: [] }, [0])[0].datosIncompletos).toBe(
      true,
    );
  });
  it('un extra en USD no toma dinero de COP ni altera el otro extracto', () => {
    const usd = { ...tarjeta, moneda: 'USD', manejo: 0, prioridad: [] };
    const meses = ['2027-01', '2027-02'];
    const sinCuenta = simularAbonoEnMoneda(usd, meses, meses[0], 300, { moneda: 'COP', disponible: 500000 });
    expect(sinCuenta).toMatchObject({ propuesta: { aplicado: 0 }, faltanteAbono: 300, faltanteMinimos: 203 });
    const resultado = simularAbonoEnMoneda(usd, meses, meses[0], 300, { moneda: 'USD', disponible: 403 });
    expect(resultado).toMatchObject({
      propuesta: { aplicado: 200 },
      faltanteAbono: 100,
      saldoOrigen: 0,
      siguiente: { minimo: 102 },
    });
    const antes = simularExtractosDeTarjeta({ ...tarjeta, prioridad: [] }, [0, 0]);
    expect(antes[1].minimo).toBe(212);
  });
});
