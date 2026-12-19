import { expect, test } from '../support/fixtures';
import { identificadorDeCorrida } from '../support/entorno';

test('reversar una transferencia deshace las dos patas y cualquier reintento es único', async ({
  apiComo,
  semilla,
}) => {
  const api = await apiComo('superadmin');
  const fecha = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());
  const origen = semilla.cuentas.ahorros;
  const destino = semilla.cuentas.corriente;
  const saldo = async (id: string) => {
    const pagina = await api.exigir('POST', '/api/v1/movements/search', {
      page: { page: 1, size: 5 },
      filter: { accounts: [id] },
    });
    return Number(pagina.totals?.cashNet?.amount);
  };
  const antes = await Promise.all([saldo(origen), saldo(destino)]);
  expect(antes.every(Number.isFinite)).toBe(true);
  const op = await api.exigir('POST', '/api/v1/operations/transfers', {
    date: fecha,
    amount: { amount: '1000', currency: 'COP' },
    sourceAccount: origen,
    destinationAccount: destino,
    description: 'Reversa dos patas ' + identificadorDeCorrida,
    idempotencyKey: 'reversa-dos-patas-' + identificadorDeCorrida,
  });
  expect(op.legs).toHaveLength(2);
  const [primera, segunda] = op.legs;
  const reversa = await api.exigir('POST', '/api/v1/movements/' + primera.id + '/reversal', { date: fecha });
  const reversaSegunda = await api.exigir('GET', '/api/v1/movements/' + segunda.id);
  expect(reversa.reversalOf).toBe(primera.id);
  expect(reversaSegunda.reversedBy).toBeTruthy();
  expect(await Promise.all([saldo(origen), saldo(destino)])).toEqual(antes);
  const repetida = await api.exigir('POST', '/api/v1/movements/' + primera.id + '/reversal', { date: fecha });
  expect(repetida.id).toBe(reversa.id);
  expect(await Promise.all([saldo(origen), saldo(destino)])).toEqual(antes);
});
test('revertir un desembolso también anula el asiento original del préstamo', async ({ apiComo, semilla }) => {
  const api = await apiComo('superadmin');
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());
  const ges = {
    date,
    direction: 2,
    counterparty: semilla.catalogos.persona,
    amount: { amount: '49000', currency: 'COP' },
    account: semilla.cuentas.ahorros,
    product: 0,
    description: 'Préstamo a anular ' + identificadorDeCorrida,
    idempotencyKey: 'desembolso-a-anular-' + identificadorDeCorrida,
  };
  const prestamo = await api.exigir('POST', '/api/v1/loans', ges);
  const movimiento = prestamo.movements[0];
  expect(Number(prestamo.obligation.totalOutstanding.amount)).toBe(49000);
  const reverso = await api.exigir('POST', '/api/v1/movements/' + movimiento.id + '/reversal', { date });
  expect(reverso.reversalOf).toBe(movimiento.id);
  const obligaciones = await api.exigir('GET', '/api/v1/obligations');
  const revertida = obligaciones.find((x: { id: string }) => x.id === prestamo.obligation.id);
  expect(Number(revertida.totalOutstanding.amount)).toBe(0);
  const repetido = await api.exigir('POST', '/api/v1/movements/' + movimiento.id + '/reversal', { date });
  expect(repetido.id).toBe(reverso.id);
});
