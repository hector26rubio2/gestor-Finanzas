import { describe, expect, it } from 'vitest';
import { CARD_BUCKET } from '@core/api';
import type { Deuda } from '@shared/proyecciones';

import { abonoParaFechaDelPlan, proyectarPagosDelPlan } from './proyeccion-de-pagos';
import { simularExtractosDeTarjeta, type TarjetaDelReparto } from './simular-extractos-de-tarjeta';

const meses = ['2027-01', '2027-02', '2027-03', '2027-04'];
const credito: Deuda = { id: 'credito', nombre: 'Crédito', tipo: 'credito', saldo: 600, tasaMensual: 0, cuotas: 4 };
const visa: Deuda = { id: 'tarjeta:x', nombre: 'Visa', tipo: 'tarjeta', saldo: 600, tasaMensual: 1, cuotas: 3 };
const t: TarjetaDelReparto = {
  id: 'x',
  nombre: 'Visa',
  moneda: 'COP',
  primerMes: '2027-01',
  tasa: 12.6825,
  manejo: 10,
  prioridad: [CARD_BUCKET.deferredInstallmentPurchases, CARD_BUCKET.zeroRatePurchases],
  compras: [
    {
      id: 'a',
      fecha: '2026-12-01',
      descripcion: 'Diferida',
      pendiente: 300,
      cuotaDelMes: 100,
      cuotaActual: 1,
      cuotas: 3,
      concepto: CARD_BUCKET.deferredInstallmentPurchases,
    },
    {
      id: 'b',
      fecha: '2026-11-01',
      descripcion: 'Sin interés',
      pendiente: 300,
      cuotaDelMes: 100,
      cuotaActual: 1,
      cuotas: 3,
      concepto: CARD_BUCKET.zeroRatePurchases,
    },
  ],
};

describe('proyección mensual del pago y saldo de deudas', () => {
  it('mantiene las cuotas hasta el mes de inicio y calcula el extra para la fecha restante', () => {
    const entrada = {
      meses,
      deudasBase: [credito],
      deudasPropuesta: [credito],
      orden: 'tasa' as const,
      inicioPropuesta: '2027-03',
    };
    const p = proyectarPagosDelPlan({ ...entrada, abonoExtra: 100 });
    expect(p.meses.map((m) => m.propuesta.abono)).toEqual([0, 0, 100, 0]);
    expect(
      p.meses.slice(0, 2).every((m) => m.base.total === m.propuesta.total && m.base.saldo === m.propuesta.saldo),
    ).toBe(true);
    expect(p.meses[2].propuesta.saldo).toBe(50);
    expect(abonoParaFechaDelPlan(entrada, '2027-03-31')).toBe(150);
    expect(abonoParaFechaDelPlan(entrada, '2027-02-28')).toBeNull();
  });

  it('mantiene fijo el base y registra el extra una sola vez', () => {
    const entrada = { meses, deudasBase: [credito], deudasPropuesta: [credito], orden: 'tasa' as const };
    const p = proyectarPagosDelPlan({ ...entrada, abonoExtra: 150 });
    expect(p.saldoInicialBase).toBe(600);
    expect(p.meses.map((m) => m.base.saldo)).toEqual([450, 300, 150, 0]);
    expect(p.meses.map((m) => m.propuesta.saldo)).toEqual([300, 0, 0, 0]);
    expect(p.meses[0].propuesta).toMatchObject({
      obligatorio: 150,
      intereses: 0,
      capital: 150,
      abono: 150,
      total: 300,
    });
    expect(p.mesSinDeudaBase).toBe('2027-04');
    expect(p.mesSinDeudaPropuesta).toBe('2027-02');
    expect(abonoParaFechaDelPlan(entrada, '2027-02-26')).toBe(150);
  });

  it('usa exactamente el extracto nativo (incluyendo manejo) y el abono no vuelve a contarse', () => {
    const p = proyectarPagosDelPlan({
      meses,
      deudasBase: [visa],
      deudasPropuesta: [visa],
      orden: 'tasa',
      abonoExtra: [150, 30, 0, 0],
      tarjetas: [t],
    });
    const fuente = simularExtractosDeTarjeta(t, [150, 30, 0, 0]);
    expect(p.meses.map((f) => f.propuesta.detalle[0].extractoNativo)).toEqual(fuente);
    expect(p.meses[0].base).toMatchObject({
      obligatorio: 213,
      intereses: 3,
      capital: 200,
      cargos: 10,
      abono: 0,
      total: 213,
    });
    expect(p.meses[0].propuesta).toMatchObject({ obligatorio: 213, abono: 150, total: 363, saldo: 250 });
    expect(p.meses[1].propuesta.intereses).toBe(0.5);
    expect(p.saldoInicialPropuesta).toBe(600);
  });

  it('mantiene el saldo hasta el vencimiento y reparte solo contra saldo pendiente real', () => {
    const p = proyectarPagosDelPlan({
      meses,
      deudasBase: [visa, credito],
      deudasPropuesta: [visa, credito],
      orden: 'tasa',
      abonoExtra: [0, 415, 0, 0],
      tarjetas: [{ ...t, primerMes: '2027-02' }],
    });
    expect(p.meses[0].propuesta.detalle[1]).toMatchObject({ saldo: 600, obligatorio: 0 });
    expect(p.meses[1].propuesta.detalle[1]).toMatchObject({ saldo: 0, obligatorio: 213, abono: 400 });
    expect(p.meses[1].propuesta.detalle[0]).toMatchObject({ saldo: 285, obligatorio: 150, abono: 15 });
  });

  it('aplica un evento explícito una vez y recalcula el mínimo según la prioridad nativa', () => {
    const entrada = {
      meses,
      deudasBase: [visa],
      deudasPropuesta: [visa],
      orden: 'tasa' as const,
      eventos: [{ tipo: 'abono' as const, id: 'abono', deudaId: 'tarjeta:x', mes: 0, monto: 200 }],
    };
    const con = proyectarPagosDelPlan({ ...entrada, abonoExtra: 0, tarjetas: [t] });
    const sin = proyectarPagosDelPlan({ ...entrada, abonoExtra: 0, tarjetas: [{ ...t, prioridad: [] }] });
    expect(con.meses[0].propuesta.abono).toBe(200);
    expect(con.meses[1].propuesta.intereses).toBe(0);
    expect(sin.meses[1].propuesta.intereses).toBe(2);
  });

  it('la fecha utiliza el mismo extracto que la gráfica y no promete resultados con tasa ausente', () => {
    const entrada = { meses, deudasBase: [visa], deudasPropuesta: [visa], orden: 'tasa' as const, tarjetas: [t] };
    expect(abonoParaFechaDelPlan(entrada, '2027-02')).toBe(100);
    expect(proyectarPagosDelPlan({ ...entrada, abonoExtra: 100 }).mesSinDeudaPropuesta).toBe('2027-02');
    expect(proyectarPagosDelPlan({ ...entrada, abonoExtra: 99 }).mesSinDeudaPropuesta).toBe('2027-03');
    expect(abonoParaFechaDelPlan({ ...entrada, tarjetas: [{ ...t, tasa: undefined }] }, '2027-02')).toBeNull();
    const noConciliada = { ...visa, tasaConocida: false };
    const sinTasa = proyectarPagosDelPlan({
      ...entrada,
      deudasBase: [noConciliada],
      deudasPropuesta: [noConciliada],
      abonoExtra: 0,
      tarjetas: [],
    });
    expect(sinTasa.meses[0].base).toMatchObject({ intereses: 0, datosIncompletos: true });
  });

  it('no cobra una tarjeta ni predice su liquidación antes del primer extracto', () => {
    const entrada = {
      meses,
      deudasBase: [visa],
      deudasPropuesta: [visa],
      orden: 'tasa' as const,
      tarjetas: [{ ...t, primerMes: '2027-06' }],
    };
    const p = proyectarPagosDelPlan({ ...entrada, abonoExtra: 1000 });
    expect(p.meses.every((f) => f.propuesta.saldo === 600 && f.propuesta.total === 0)).toBe(true);
    expect(p.mesSinDeudaPropuesta).toBeNull();
    expect(abonoParaFechaDelPlan(entrada, '2027-04')).toBeNull();
  });
  it('no sustituye una tarjeta excluida o ajustada ni oculta una deuda futura', () => {
    const entrada = {
      meses,
      deudasBase: [visa],
      deudasPropuesta: [{ ...visa, saldo: 400 }],
      orden: 'saldo' as const,
      tarjetas: [t],
    };
    expect(proyectarPagosDelPlan({ ...entrada, abonoExtra: 0 }).meses[0].propuesta.cargos).toBe(0);
    const futura = { ...credito, desdeMes: 2 };
    const p = proyectarPagosDelPlan({ ...entrada, deudasPropuesta: [futura], abonoExtra: 1000 });
    expect(p.meses[0].propuesta.saldo).toBe(0);
    expect(p.mesSinDeudaPropuesta).toBe('2027-03');
    expect(abonoParaFechaDelPlan({ ...entrada, deudasPropuesta: [futura] }, '2027-02')).toBeNull();
  });
});
