import { expect, test } from '../support/fixtures';
import { identificadorDeCorrida } from '../support/entorno';

test('dos altas simultáneas de la misma tarjeta prestada sin categoría crean una sola deuda y ningún movimiento', async ({
  apiComo,
  semilla,
}) => {
  const uno = await apiComo('superadmin');
  const dos = await apiComo('superadmin');
  const obligaciones = () => uno.exigir<{ id: string }[]>('GET', '/api/v1/obligations');
  const movimientos = async () =>
    (
      await uno.exigir('POST', '/api/v1/movements/search', {
        page: { page: 1, size: 5 },
        filter: {},
      })
    ).total;
  const [antesObligaciones, antesMovimientos] = await Promise.all([obligaciones(), movimientos()]);
  const body = {
    date: new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date()),
    direction: 2,
    counterparty: semilla.catalogos.persona,
    amount: { amount: '180000', currency: 'COP' },
    monthlyRate: 0.02,
    termMonths: 6,
    product: 0,
    borrowedCard: true,
    borrowedCardName: 'Tarjeta de prueba',
    description: 'Una sola deuda ' + identificadorDeCorrida,
    idempotencyKey: 'deuda-prestada-' + identificadorDeCorrida,
  };
  const [a, b] = await Promise.all([
    uno.exigir('POST', '/api/v1/loans', body),
    dos.exigir('POST', '/api/v1/loans', body),
  ]);
  expect(a.obligation.id).toBe(b.obligation.id);
  expect(a.movements).toHaveLength(0);
  expect(b.movements).toHaveLength(0);
  expect(await movimientos()).toBe(antesMovimientos);
  const despues = await obligaciones();
  expect(despues).toHaveLength(antesObligaciones.length + 1);
  expect(despues.filter((x) => x.id === a.obligation.id)).toHaveLength(1);
});
