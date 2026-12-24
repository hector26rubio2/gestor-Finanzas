import { describe, expect, it } from 'vitest';
import { agruparCuentasPorTipo, idVigenteDeCuenta, serieDeSaldo, serieDeSaldoDeCuenta } from './cuentas-tableta-logica';

describe('agruparCuentasPorTipo', () => {
  it('ordena por tipo, omite los vacíos y suma cada moneda por separado', () => {
    const cuentas = [
      { id: 'a', type: 'credit' as const, currency: 'COP', saldo: -50 },
      { id: 'b', type: 'savings' as const, currency: 'COP', saldo: 100 },
      { id: 'c', type: 'savings' as const, currency: 'COP', saldo: 20 },
      { id: 'd', type: 'savings' as const, currency: 'USD', saldo: 500 },
    ];
    const grupos = agruparCuentasPorTipo(cuentas, (cuenta) => cuenta.saldo);
    expect(grupos.map((grupo) => grupo.tipo)).toEqual(['savings', 'credit']);
    expect(grupos[0].subtotales).toEqual([
      { moneda: 'COP', total: 120 },
      { moneda: 'USD', total: 500 },
    ]);
    expect(grupos[1].subtotales).toEqual([{ moneda: 'COP', total: -50 }]);
  });
});

describe('serieDeSaldo', () => {
  it('reconstruye el saldo de cada día hacia atrás desde el saldo actual', () => {
    const serie = serieDeSaldo(1000, [
      { date: '2026-12-03', amount: -100 },
      { date: '2026-12-03', amount: -50 },
      { date: '2026-12-01', amount: 400 },
    ]);
    expect(serie).toEqual([
      { fecha: '2026-12-01', saldo: 1150 },
      { fecha: '2026-12-03', saldo: 1000 },
    ]);
  });

  it('limita los puntos a los más recientes', () => {
    const movimientos = Array.from({ length: 5 }, (_, i) => ({ date: `2026-12-0${i + 1}`, amount: 10 }));
    expect(serieDeSaldo(100, movimientos, 3).map((punto) => punto.fecha)).toEqual([
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
    ]);
  });

  it('sin movimientos no hay serie', () => {
    expect(serieDeSaldo(10, [])).toEqual([]);
  });
});

describe('idVigenteDeCuenta', () => {
  it('conserva la elegida si sigue en la lista y si no cae a la primera', () => {
    expect(idVigenteDeCuenta(['a', 'b'], 'b')).toBe('b');
    expect(idVigenteDeCuenta(['a', 'b'], 'z')).toBe('a');
    expect(idVigenteDeCuenta([], null)).toBeNull();
  });
});

describe('serieDeSaldoDeCuenta', () => {
  it('solo usa los movimientos de la cuenta elegida', () => {
    const serie = serieDeSaldoDeCuenta(1000, 'a', [
      { accountId: 'a', date: '2026-12-03', amount: -100 },
      { accountId: 'b', date: '2026-12-03', amount: -900 },
      { accountId: 'b', date: '2026-12-02', amount: 500 },
      { accountId: 'a', date: '2026-12-01', amount: 400 },
    ]);
    expect(serie).toEqual([
      { fecha: '2026-12-01', saldo: 1100 },
      { fecha: '2026-12-03', saldo: 1000 },
    ]);
  });
});
