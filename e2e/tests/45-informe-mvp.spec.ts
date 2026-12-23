import { identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import type { Locator, Page } from '../support/fixtures';
import { atajo, dialogo, elegirCategoriaCompacta, guardarDialogo, ir } from '../support/ui';

async function filaDeCategoria(page: Page, nombre: string): Promise<Locator> {
  const gastos = page.getByRole('region', { name: 'Gastos', exact: true });
  await gastos.getByRole('combobox', { name: /^Filas por página/ }).click();
  await page.getByRole('option', { name: '24', exact: true }).click();
  const fila = gastos.locator('tbody tr').filter({ has: page.getByText(nombre, { exact: true }) });
  const siguiente = gastos.getByRole('button', { name: 'Página siguiente', exact: true });
  while (!(await fila.count()) && (await siguiente.isEnabled())) {
    const primero = await gastos.locator('tbody tr').first().innerText();
    await siguiente.click();
    await expect(gastos.locator('tbody tr').first()).not.toHaveText(primero);
  }
  await expect(fila).toBeVisible();
  return fila;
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
  const nuevo = dialogo(page);
  await expect(nuevo.locator('[data-slot=abrir-categorias-movimiento]')).toBeVisible();
  await elegirCategoriaCompacta(nuevo, categoria);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(origen);
});
