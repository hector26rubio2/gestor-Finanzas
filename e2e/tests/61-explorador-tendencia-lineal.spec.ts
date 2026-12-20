import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Explorador configura y vuelve a abrir una tendencia lineal histórica como variante de Línea', async ({
  page,
}) => {
  page.setDefaultTimeout(10_000);
  const hoy = new Date();
  const filas = [4, 3, 1, 0].map((meses, indice) => {
    const fecha = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - meses, 1)).toISOString().slice(0, 10);
    const importe = String(indice * 100);
    return {
      id: '936af1e7-c9c7-4c1a-bed7-0e143058baa' + indice,
      date: fecha,
      kind: 2,
      effect: 2,
      flow: 2,
      amount: {
        original: { amount: importe, currency: 'COP' },
        base: { amount: importe, currency: 'COP' },
        rate: '1',
        rateAsOf: fecha,
      },
      links: {},
      linkNames: {},
      origin: 0,
      createdAt: fecha + 'T12:00:00Z',
      description: 'Gasto sintético',
      reversalOf: null,
      reversedBy: null,
      purchaseApr: null,
    };
  });
  await page.route('**/api/v1/movements/search', (route) =>
    route.fulfill({ json: { items: filas, page: 1, size: 100, total: filas.length, totalPages: 1, hasNext: false } }),
  );
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'reports');
  await page.getByRole('tab', { name: 'Explorador', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar gráfica', exact: true }).click();
  const editor = page.getByRole('dialog');
  await editor.getByRole('radio', { name: 'Línea', exact: true }).click();
  await editor.locator('input[name="titulo"]').fill('Tendencia histórica sintética');
  const variante = editor.getByRole('combobox', { name: /estilo/i });
  await variante.click();
  await page.getByRole('option', { name: 'Tendencia lineal', exact: true }).click();
  await expect(editor.getByText('La línea no predice ni implica causalidad.', { exact: false })).toBeVisible();
  await expect(editor.locator('fin-chart canvas').first()).toBeVisible();
  await editor.getByRole('button', { name: 'Guardar', exact: true }).click();
  const tarjeta = page
    .locator('app-tarjetas-del-explorador article')
    .filter({ has: page.getByRole('heading', { name: 'Tendencia histórica sintética', exact: true }) });
  await expect(tarjeta).toHaveCount(1);
  await expect(tarjeta.locator('fin-chart canvas').first()).toBeVisible();
  await tarjeta.locator('[data-tour="explorador-editar"]').click();
  await expect(editor.getByRole('combobox', { name: /estilo.*tendencia lineal/i })).toBeVisible();
});
