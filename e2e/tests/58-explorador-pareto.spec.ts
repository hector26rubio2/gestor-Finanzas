import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Explorador crea y vuelve a editar una gráfica de Pareto desde la barra', async ({ page }) => {
  page.setDefaultTimeout(10000);
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'reports');
  await page.getByRole('tab', { name: 'Explorador' }).click();
  await page.getByRole('button', { name: 'Agregar gráfica', exact: true }).click();
  const editor = page.getByRole('dialog');
  await editor.getByRole('radio', { name: 'Pareto', exact: true }).click();
  const grupos = editor.getByRole('spinbutton', { name: 'Grupos principales', exact: true });
  await grupos.fill('3');
  await grupos.blur();
  await editor.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(editor).toHaveCount(0);
  const tarjeta = page
    .locator('app-tarjetas-del-explorador article')
    .filter({ has: page.getByRole('heading', { name: 'Pareto', exact: true }) });
  await expect(tarjeta).toHaveCount(1);
  await tarjeta.locator('[data-tour="explorador-editar"]').click();
  await expect(editor.locator('input[type="number"]')).toHaveValue('3');
});
