import { identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { atajo, dialogo, guardarDialogo, ir } from '../support/ui';

test('CAT-01/02 categoría con límite disponible sin recargar', async ({ page, vigilancia }) => {
  await ir(page, 'settings?section=categories');
  const categoria = 'Viajes ' + identificadorDeCorrida;
  await page.getByRole('button', { name: 'Nueva categoría', exact: true }).click();
  const formulario = dialogo(page);
  await formulario.locator('input[name="gestion.name"]').fill(categoria);
  await formulario
    .getByLabel(/Límite mensual/)
    .first()
    .fill('125000');
  await guardarDialogo(page, vigilancia, /POST .*categories/);
  await expect(formulario).toBeHidden();
  await expect(page.locator(`[data-categoria="${categoria}"]`)).toContainText(/125[., ]?000/);
  const origen = await page.evaluate(() => performance.timeOrigin);
  await page.locator('a[href="/movements"]:visible').first().click();
  await expect(page).toHaveURL(/\/movements/);
  await atajo(page, 'n', 'g');
  const selector = dialogo(page).locator('[data-slot=select-trigger][aria-label^="Categoría"]');
  await selector.click();
  const opcion = page.getByRole('option', { name: categoria, exact: true });
  await expect(opcion).toHaveCount(1);
  await opcion.click();
  await expect(selector).toContainText(categoria);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(origen);
});
