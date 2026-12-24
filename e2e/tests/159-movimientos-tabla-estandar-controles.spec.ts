import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Movimientos Escritorio: ocultar una columna la quita de la tabla y se puede devolver', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ir(page, 'movements');
  const tabla = page.locator('app-movimientos-tabla');
  const cabecera = tabla.getByRole('columnheader', { name: 'Estado', exact: true });
  const columnas = page.locator('[data-tour=tabla-columnas]');
  const estado = page.getByRole('menuitemcheckbox', { name: 'Estado', exact: true });
  await expect(cabecera).toBeVisible();
  await columnas.click();
  await expect(estado).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('menuitemcheckbox', { name: 'Descripción', exact: true })).toHaveCount(0);
  await estado.click();
  await expect(cabecera).toHaveCount(0);
  if (!(await estado.isVisible())) await columnas.click();
  await estado.click();
  await expect(cabecera).toBeVisible();
});
