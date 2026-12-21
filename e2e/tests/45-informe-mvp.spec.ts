import { identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import type { Locator, Page } from '../support/fixtures';
import { atajo, dialogo, guardarDialogo, ir } from '../support/ui';

async function filaDeCategoria(page: Page, nombre: string): Promise<Locator> {
  await page
    .getByRole('combobox', { name: /^Filas por página/ })
    .first()
    .click();
  await page.getByRole('option', { name: '24', exact: true }).click();
  return page.locator('tbody tr').filter({ has: page.getByText(nombre, { exact: true }) });
}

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
  await expect(await filaDeCategoria(page, categoria)).toContainText(/125[., ]?000/);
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
