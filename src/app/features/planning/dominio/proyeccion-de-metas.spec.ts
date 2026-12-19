import { describe, expect, it } from 'vitest';
import { type MetaDeReparto } from './bolsa-mensual';
import { proyectarCdt, proyectarMetaDeAhorro } from './proyeccion-de-metas';

const meses = (...flujos: number[]) =>
  flujos.map((flujo, i) => ({
    id: '2027-' + String(i + 1).padStart(2, '0'),
    flujo,
  }));

describe('proyecciones de ahorro y de CDT desde la caja', () => {
  it('no aporta ni inmoviliza capital antes del inicio y sigue contando el flujo base', () => {
    const meses = [
      { id: '2027-01', flujo: 100 },
      { id: '2027-02', flujo: 100 },
      { id: '2027-03', flujo: 100 },
    ];
    const ahorro = proyectarMetaDeAhorro(0, meses, {
      colchon: 0,
      objetivo: 200,
      aporteMensual: 100,
      desdeMes: '2027-03',
    });
    const cdt = proyectarCdt(0, meses, { colchon: 0, capital: 200, plazoMeses: 12, tasaAnual: 8, desdeMes: '2027-03' });
    expect(ahorro.puntos.map((m) => [m.caja, m.aporte])).toEqual([
      [100, 0],
      [200, 0],
      [300, 100],
    ]);
    expect(cdt.puntos.map((m) => [m.caja, m.aporte])).toEqual([
      [100, 0],
      [200, 0],
      [100, 200],
    ]);
    expect(cdt.mesVencimiento).toBe('2028-03');
  });

  it('libera capacidad en el mes que termina una cuota y mide el faltante a la fecha objetivo', () => {
    const resultado = proyectarMetaDeAhorro(200, meses(100, -20, 300, 320), {
      colchon: 200,
      objetivo: 300,
      aporteMensual: 180,
      mesObjetivo: '2027-02',
    });
    expect(resultado.puntos.map((p) => p.aporte)).toEqual([100, 0, 180, 20]);
    expect(resultado).toMatchObject({ mesAlcanzado: '2027-04', faltanteEnFecha: 220, faltante: 0 });
    expect(resultado.puntos[2]).toMatchObject({ acumulado: 280, caja: 580, cajaLibre: 100 });
  });

  it('no da por ahorrado lo invertido, ni convierte la reserva de un mes en sobrante del siguiente', () => {
    const resultado = proyectarMetaDeAhorro(500, meses(300, 0, 0), {
      colchon: 250,
      objetivo: 900,
      aporteMensual: 300,
    });
    expect(resultado).toMatchObject({ ahorroInicial: 0, mesAlcanzado: null, faltante: 600 });
    expect(resultado.puntos.map((p) => [p.aporte, p.caja, p.reservado, p.cajaLibre])).toEqual([
      [300, 800, 300, 250],
      [0, 800, 300, 250],
      [0, 800, 300, 250],
    ]);
  });

  it('mantiene las demás metas con prioridad y solo descuenta una vez una compra cubierta', () => {
    const vacaciones: MetaDeReparto = {
      id: 'cartagena',
      destino: 'vacaciones',
      objetivo: 100,
      aporte: 100,
      mesDeUso: '2027-03',
    };
    const resultado = proyectarMetaDeAhorro(400, meses(200, 200, 0, 0), {
      colchon: 250,
      objetivo: 120,
      aporteMensual: 100,
      ahorradoInicial: 50,
      metas: [vacaciones],
      mesDeUso: '2027-02',
    });
    expect(resultado).toMatchObject({ ahorroInicial: 50, mesAlcanzado: '2027-01', mesDeUso: '2027-02' });
    expect(resultado.puntos.map((p) => [p.aporte, p.uso, p.caja, p.reservado])).toEqual([
      [70, 0, 600, 120],
      [0, 120, 680, 0],
      [0, 0, 580, 0],
      [0, 0, 580, 0],
    ]);
  });

  it('no ejecuta una compra no financiada aunque se alcance el ahorro luego', () => {
    const resultado = proyectarMetaDeAhorro(100, meses(25, 25, 75), {
      colchon: 100,
      objetivo: 100,
      aporteMensual: 100,
      mesObjetivo: '2027-02',
      mesDeUso: '2027-02',
    });
    expect(resultado).toMatchObject({ mesAlcanzado: '2027-03', mesDeUso: null, faltanteEnFecha: 50 });
    expect(resultado.puntos.every((p) => p.uso === 0)).toBe(true);
  });

  it('no constituye un CDT si gastaría reservas o el colchón', () => {
    const metas: MetaDeReparto[] = [{ id: 'viaje', destino: 'vacaciones', objetivo: 100, aporte: 100 }];
    const resultado = proyectarCdt(200, meses(100, -10, 100), {
      colchon: 200,
      capital: 100,
      plazoMeses: 3,
      tasaAnual: 10,
      metas,
    });
    expect(resultado).toMatchObject({ mesConstitucion: null, mesVencimiento: null, faltante: 10, rendimiento: null });
    expect(resultado.puntos.every((p) => p.aporte === 0)).toBe(true);
  });

  it('aparta capital fijo una vez, muestra valor bruto simulado y devuelve capital e interés solo al vencer', () => {
    const resultado = proyectarCdt(200, meses(0, 20, 10, 0, 0, 0, 0), {
      colchon: 200,
      capital: 30,
      plazoMeses: 3,
      tasaAnual: 12,
    });
    expect(resultado).toMatchObject({
      mesConstitucion: '2027-03',
      mesVencimiento: '2027-06',
      capital: 30,
      rendimiento: 0.86,
      valorAlVencimiento: 30.86,
      faltante: 0,
    });
    expect(resultado.puntos.map((p) => p.aporte)).toEqual([0, 0, 30, 0, 0, 0, 0]);
    expect(resultado.puntos.map((p) => p.restituido)).toEqual([0, 0, 0, 0, 0, 30.86, 0]);
    expect(resultado.puntos[4]).toMatchObject({ caja: 200, capitalInvertido: 30 });
    expect(resultado.puntos[5]).toMatchObject({ caja: 230.86, capitalInvertido: 0, valorInvertido: 0 });
  });

  it('no cambia en silencio una constitución pedida en una fecha sin fondos', () => {
    const resultado = proyectarCdt(200, meses(0, 200), {
      colchon: 200,
      capital: 100,
      plazoMeses: 3,
      tasaAnual: 12,
      mesConstitucion: '2027-01',
    });
    expect(resultado).toMatchObject({ mesConstitucion: null, faltante: 100, supuestoValido: true });
    expect(resultado.puntos.every((p) => p.aporte === 0)).toBe(true);
  });

  it('si la ventana termina antes del vencimiento, el capital no vuelve a figurar como disponible', () => {
    const resultado = proyectarCdt(1000, meses(0, 0), { colchon: 100, capital: 300, plazoMeses: 12, tasaAnual: 10 });
    expect(resultado).toMatchObject({ mesVencimiento: '2028-01', valorAlVencimiento: 330 });
    expect(resultado.puntos[1]).toMatchObject({ caja: 700, capitalInvertido: 300, restituido: 0 });
  });

  it('rechaza términos y tasas no aptos para la proyección en vez de inventar rentabilidad', () => {
    for (const [plazoMeses, tasaAnual] of [
      [0, 12],
      [1.5, 12],
      [3, NaN],
      [3, -1],
      [600, Number.MAX_VALUE],
    ]) {
      const resultado = proyectarCdt(1000, meses(0), { colchon: 100, capital: 300, plazoMeses, tasaAnual });
      expect(resultado).toMatchObject({ supuestoValido: false, mesConstitucion: null, valorAlVencimiento: null });
    }
  });
});
