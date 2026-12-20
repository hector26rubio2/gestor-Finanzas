import { bandaEmpiricaDeCaja } from './caja-estadistica';
import { cajaPorMes, estimarCaja, rangoDeCaja } from './caja-estadistica';

describe('caja observada y estimada', () => {
  const hoy = '2028-03-16';
  const m = { id: '1', date: '2028-02-06', accountId: 'caja', amount: 800, status: 'confirmed' as const };
  const cuentas = new Set(['caja']);
  const aperturas = new Set(['apertura']);

  it('toma meses cerrados y separa entradas y salidas de cuentas líquidas', () => {
    expect(rangoDeCaja(hoy, 2)).toEqual({ start: '2028-01-01', end: '2028-02-29' });
    expect(
      cajaPorMes(
        [
          m,
          { ...m, id: '2', amount: -300 },
          { ...m, id: '3', accountId: 'tarjeta', amount: -999 },
          { ...m, id: 'apertura', amount: 12000 },
          { ...m, id: '4', status: 'pending' },
          { ...m, id: '5', date: '2028-03-08' },
        ],
        cuentas,
        aperturas,
        hoy,
        2,
        'COP',
        true,
      ),
    ).toEqual([
      { mes: '2028-01', entradas: 0, salidas: 0, neto: 0 },
      { mes: '2028-02', entradas: 800, salidas: 300, neto: 500 },
    ]);
  });

  it('cuenta capital y aportes/retiros como caja, no duplica compras de tarjeta y netea transferencias propias', () => {
    const evento = (id: string, amount: number, accountId = 'caja') => ({ ...m, id, amount, accountId });
    const capital = { ...evento('abono-capital', -300), effect: 'neutral' };
    const aporte = { ...evento('aporte-inversion', -200), effect: 'neutral' };
    const retiro = { ...evento('retiro-inversion', 75), effect: 'neutral' };
    const pagoTarjeta = { ...evento('pago-desde-caja', -50), effect: 'neutral' };
    const compraTarjeta = { ...evento('compra-tarjeta', -900, 'tarjeta'), effect: 'expense' };
    const transferenciaSale = { ...evento('transferencia-sale', -250), effect: 'neutral' };
    const transferenciaEntra = { ...evento('transferencia-entra', 250, 'ahorro'), effect: 'neutral' };
    const historico = cajaPorMes(
      [capital, aporte, retiro, pagoTarjeta, compraTarjeta, transferenciaSale, transferenciaEntra],
      new Set(['caja', 'ahorro']),
      aperturas,
      hoy,
      2,
      'COP',
      true,
    );
    expect(historico?.at(-1)).toEqual({ mes: '2028-02', entradas: 325, salidas: 800, neto: -475 });
  });

  it('no confunde falta de cobertura o historia vacía con caja cero', () => {
    expect(cajaPorMes([m], cuentas, aperturas, hoy, 2, 'COP', false)).toBeNull();
    expect(cajaPorMes([], cuentas, aperturas, hoy, 2, 'COP', true)).toEqual([]);
    expect(estimarCaja([{ neto: 100 }, { neto: 200 }], null, hoy, 3)).toEqual([]);
  });

  it('parte del saldo confirmado y prorratea sólo los días que restan del mes actual', () => {
    expect(estimarCaja([{ neto: 200 }, { neto: 420 }], 1000, hoy, 2)).toEqual([
      { mes: '2028-03', estimado: 1150 },
      { mes: '2028-04', estimado: 1460 },
    ]);
  });
});

it('no muestra percentiles con muestra corta y conserva resultados repetibles para doce meses variables', () => {
  const muestra = Array.from({ length: 12 }, (_, i) => ({ neto: 40 * (i - 5) }));
  expect(bandaEmpiricaDeCaja(muestra.slice(0, 11), 1000, '2026-12-15', 3)).toEqual([]);
  expect(
    bandaEmpiricaDeCaja(
      muestra.map(() => ({ neto: 40 })),
      1000,
      '2026-12-15',
      3,
    ),
  ).toEqual([]);
  const banda = bandaEmpiricaDeCaja(muestra, 1000, '2026-12-15', 3);
  expect(banda).toHaveLength(3);
  expect(banda[0].inferior).toBeLessThan(1000);
  expect(banda[0].superior).toBeGreaterThan(1000);
  expect(bandaEmpiricaDeCaja(muestra, 1000, '2026-12-15', 3)).toEqual(banda);
});
