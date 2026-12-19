import { describe, expect, it } from 'vitest';
import {
  cierreDelMes,
  contextoDelMes,
  DIA,
  escalaTemporalDelPlan,
  fechasEnRango,
  inicioDelMes,
  mesesConDeuda,
} from './escala-temporal-del-plan';

describe('Escala temporal del plan', () => {
  it('usa el �ltimo d�a real, incluidos a�o bisiesto y cambio de a�o', () => {
    expect(cierreDelMes('2028-02')).toBe(Date.UTC(2028, 1, 29));
    expect(cierreDelMes('2027-02')).toBe(Date.UTC(2027, 1, 28));
    expect(cierreDelMes('2027-12')).toBe(Date.UTC(2027, 11, 31));
  });
  it('ofrece escala UTC, zoom por rueda, desplazamiento y selector de rango', () => {
    const escala = escalaTemporalDelPlan(['2026-12', '2027-02'], 'es-CO', '#555', '#fff');
    expect(escala.xAxis).toMatchObject({
      type: 'time',
      min: inicioDelMes('2026-12'),
      max: cierreDelMes('2027-02'),
      minInterval: DIA,
    });
    expect(escala.dataZoom[0]).toMatchObject({
      type: 'inside',
      zoomOnMouseWheel: true,
      moveOnMouseMove: true,
      filterMode: 'none',
      minValueSpan: 2 * DIA,
    });
    expect(escala.dataZoom[1]).toMatchObject({ type: 'slider', start: 0, end: 100 });
  });
  it('enumera solo compromisos con fecha dentro del rango visible', () => {
    expect(
      fechasEnRango([{ fecha: '2027-01-17' }, {}, { fecha: '2027-01-15' }, { fecha: '2027-01-05' }], {
        desde: Date.UTC(2027, 0, 15, 19),
        hasta: Date.UTC(2027, 0, 17),
      }),
    ).toEqual([{ fecha: '2027-01-15' }, { fecha: '2027-01-17' }]);
  });
});

it('encuadra tres meses de calendario aunque cambie el año', () => {
  expect(contextoDelMes('2029-09')).toEqual({ desde: Date.UTC(2029, 7, 1), hasta: Date.UTC(2029, 10, 1) - 1 });
  expect(contextoDelMes('2028-01')).toEqual({ desde: Date.UTC(2027, 11, 1), hasta: Date.UTC(2028, 2, 1) - 1 });
});

describe('Horizonte de deuda', () => {
  const saldo = (base: number, propuesta: number, pago = 0) => ({
    base: { saldo: base, total: pago },
    propuesta: { saldo: propuesta, total: 0 },
  });
  it('termina en la última cuota sin añadir una cola de ceros', () => {
    const filas = [saldo(120, 0), saldo(50, 0), saldo(0, 0, 50), saldo(0, 0)];
    expect(mesesConDeuda(filas)).toEqual(filas.slice(0, 3));
  });
  it('no recorta una propuesta que queda activa después de liquidar el base', () => {
    const filas = [saldo(0, 90), saldo(0, 65), saldo(0, 10)];
    expect(mesesConDeuda(filas)).toEqual(filas);
  });
});
