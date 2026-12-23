import { identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { ir, panelLateral } from '../support/ui';

const fecha = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10);
const dinero = (amount: string) => ({ amount, currency: 'COP' });

test('TAR-20 la tarjeta muestra su saldo a favor y un extracto errado se anula con motivo', async ({
  page,
  semilla,
  apiComo,
}) => {
  const api = await apiComo('superadmin');
  const nombre = 'Tarjeta anulación ' + identificadorDeCorrida;
  const tasa = { rate: '0.27' };
  const tarjeta = await api.exigir<{ id: string }>('POST', '/api/v1/cards', {
    name: nombre,
    currency: 'COP',
    creditLimit: dinero('3000000'),
    cycle: { statementDay: 20, paymentDueDay: 5 },
    terms: {
      purchaseApr: tasa,
      cashAdvanceApr: tasa,
      internationalPurchaseApr: tasa,
      deferredDefaultApr: tasa,
      minimumPaymentRate: { rate: '0.05' },
      minimumPaymentFloor: dinero('40000'),
      gracePeriodDays: 20,
    },
  });
  await api.exigir('POST', '/api/v1/operations/card-payments', {
    date: fecha(-2),
    amount: dinero('45000'),
    card: tarjeta.id,
    account: semilla.cuentas.ahorros,
    description: 'Pago de más ' + identificadorDeCorrida,
    idempotencyKey: 'pago-de-mas-' + identificadorDeCorrida,
  });
  await api.exigir('POST', `/api/v1/cards/${tarjeta.id}/statements`, {
    periodStart: fecha(-35),
    statementDate: fecha(-5),
    dueDate: fecha(5),
    closingBalance: dinero('520000'),
    billedAmount: dinero('340000'),
    minimumPayment: dinero('65000'),
  });

  const abrirTarjeta = async () => {
    await page.setViewportSize({ width: 2560, height: 1080 });
    await ir(page, 'accounts');
    const main = page.locator('main');
    await main.getByPlaceholder('Nombre o terminación').fill(nombre);
    await page.getByRole('option', { name: new RegExp(nombre) }).click();
    await main.getByRole('button', { name: new RegExp('^Ver detalle: ' + nombre) }).click();
    const panel = panelLateral(page);
    await expect(panel.locator('[data-slot="saldo-a-favor-de-tarjeta"]')).toContainText(/45[.,]000/);
    const extractos = panel.locator('[data-slot="extractos-registrados"]');
    await extractos.locator('summary').click();
    return extractos;
  };

  const extractos = await abrirTarjeta();
  await extractos.getByRole('button', { name: 'Anular extracto', exact: true }).click();
  const dialogo = page.getByRole('alertdialog');
  await dialogo.getByRole('textbox', { name: 'Motivo' }).fill('Fecha errada');
  await dialogo.getByRole('button', { name: 'Anular extracto', exact: true }).click();
  await expect(extractos.locator('[data-slot="extracto-anulado"]')).toContainText('Fecha errada');

  await page.reload();
  const trasRecargar = await abrirTarjeta();
  await expect(trasRecargar.locator('[data-slot="extracto-anulado"]')).toContainText('Fecha errada');
  await expect(trasRecargar.getByRole('button', { name: 'Anular extracto', exact: true })).toHaveCount(0);
});

for (const [marcada, quedan] of [
  [false, 1],
  [true, 0],
] as const) {
  test(`PLA-20 borrar un plan ${marcada ? 'eliminando' : 'conservando'} sus pendientes`, async ({ page, apiComo }) => {
    const api = await apiComo('superadmin');
    const nombre = `Plan ${marcada ? 'sin' : 'con'} pendientes ${identificadorDeCorrida}`;
    const plan = await api.exigir<{ id: string }>('POST', '/api/v1/planning/plans/purchases', {
      name: nombre,
      layoutJson: '{"version":1}',
    });
    const mes = fecha(0).slice(0, 7) + '-01';
    const ruta = '/api/v1/planning/execution/purchases';
    const [accion] = await api.exigir<{ id: string }[]>('POST', ruta, {
      planId: plan.id,
      actions: [{ key: 'uno', type: 'compra', month: mes, name: nombre, amount: 120000, currency: 'COP' }],
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await ir(page, 'planning');
    await page.getByRole('tab', { name: 'Compra', exact: true }).first().click();
    const vistas = page.locator('fin-vistas-guardadas');
    await vistas.locator('[data-slot=select-trigger]').first().click();
    await page.getByRole('option', { name: new RegExp(nombre) }).click();
    await vistas.getByRole('button', { name: 'Más acciones del plan', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Borrar', exact: true }).click();
    const dialogo = page.getByRole('alertdialog');
    if (marcada) await dialogo.getByRole('checkbox', { name: /pendientes de este plan/ }).check();
    await dialogo.getByRole('button', { name: 'Borrar', exact: true }).click();

    await expect
      .poll(async () =>
        (await api.exigir<{ id: string }[]>('GET', '/api/v1/planning/plans/purchases')).map((p) => p.id),
      )
      .not.toContain(plan.id);
    const pendientes = await api.exigir<{ id: string }[]>('GET', `${ruta}?from=${mes}&to=${mes}`);
    expect(pendientes.filter((a) => a.id === accion.id)).toHaveLength(quedan);
  });
}
