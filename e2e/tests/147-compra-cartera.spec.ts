import { expect, test } from '../support/fixtures';
import { identificadorDeCorrida } from '../support/entorno';
import { ir, panelLateral } from '../support/ui';

const dinero = (amount: string) => ({ amount, currency: 'COP' });

test('compra de cartera real: vista previa sin escribir, confirmación neutral y dos saldos conciliados', async ({
  page,
  apiComo,
  vigilancia,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const api = await apiComo('superadmin');
  const nombreOrigen = `Cartera origen ${identificadorDeCorrida}`;
  const nombreDestino = `Cartera destino ${identificadorDeCorrida}`;
  const crear = (name: string) =>
    api.exigir('POST', '/api/v1/cards', {
      name,
      currency: 'COP',
      creditLimit: dinero('5000000'),
      cycle: { statementDay: 15, paymentDueDay: 5 },
      terms: {
        purchaseApr: { rate: '0' },
        cashAdvanceApr: { rate: '0' },
        internationalPurchaseApr: { rate: '0' },
        deferredDefaultApr: { rate: '0' },
        minimumPaymentRate: { rate: '0' },
        gracePeriodDays: 20,
      },
    });
  const origen = await crear(nombreOrigen);
  const destino = await crear(nombreDestino);
  const fecha = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Bogota' });
  await api.exigir('POST', '/api/v1/movements', {
    date: fecha,
    kind: 20,
    effect: 2,
    flow: 2,
    amount: dinero('1000000'),
    links: { card: origen.id },
    description: 'Deuda original sintética',
  });
  const deuda = async (id: string) => Number((await api.exigir('GET', `/api/v1/cards/${id}/status`)).debt.amount);
  expect(await deuda(origen.id)).toBe(1000000);
  expect(await deuda(destino.id)).toBe(0);
  await ir(page, 'accounts');
  const main = page.locator('main');
  const busqueda = main.getByPlaceholder('Nombre o terminación');
  await busqueda.fill(nombreDestino);
  await page.getByRole('option', { name: new RegExp(nombreDestino) }).click();
  await main.getByRole('button', { name: `Ver extracto y detalle · ${nombreDestino}`, exact: true }).click();
  await panelLateral(page).getByRole('button', { name: 'Compra de cartera', exact: true }).click();
  const form = page.getByTestId('balance-transfer-form');
  await expect(form).toBeVisible();
  await form.getByTestId('balance-transfer-origin').selectOption(origen.id);
  await form.getByTestId('balance-transfer-amount').fill('600000');
  await form.getByTestId('balance-transfer-rate').fill('0');
  await form.getByTestId('balance-transfer-installments').fill('6');
  const marca = vigilancia.marca();
  await form.getByTestId('balance-transfer-review').click();
  await expect(form.getByTestId('balance-transfer-preview')).toContainText('1000000');
  expect(await deuda(origen.id)).toBe(1000000);
  expect(await deuda(destino.id)).toBe(0);
  expect(
    vigilancia.escriturasDesde(marca).filter((x) => x.ruta.endsWith('/operations/balance-transfers')),
  ).toHaveLength(0);
  await form.getByTestId('balance-transfer-confirm').click();
  await expect(form).toBeHidden();
  expect(await deuda(origen.id)).toBe(400000);
  expect(await deuda(destino.id)).toBe(600000);
  const lista = await api.exigir('POST', '/api/v1/movements/search', {
    filter: { cards: [origen.id, destino.id] },
    page: { page: 1, size: 100 },
  });
  const cargo = lista.items.find((m: any) => m.kind === 25);
  expect(cargo.effect).toBe(0);
  expect(cargo.cardBucket).toBe(15);
  expect(cargo.installments).toBe(6);
  const pata = lista.items.find((m: any) => m.id !== cargo.id && m.links.operation === cargo.links.operation);
  expect(pata).toMatchObject({ kind: 21, effect: 0, flow: 1 });
  expect(pata.links.account ?? null).toBeNull();
  expect(
    vigilancia.escriturasDesde(marca).filter((x) => x.ruta.endsWith('/operations/balance-transfers')),
  ).toHaveLength(1);
});
