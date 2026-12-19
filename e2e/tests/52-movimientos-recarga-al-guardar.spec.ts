import { expect, test } from '../support/fixtures';
import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { dialogo, elegir, ir } from '../support/ui';
import { nombres } from '../support/semilla';

test('guardar desde Movimientos actualiza el listado remoto sin recargar la página', async ({ page }) => {
  const descripcion = 'Gasto recarga automática ' + identificadorDeCorrida;
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'movements');
  await expect(page.getByRole('row').nth(1)).toBeVisible();
  await page
    .getByRole('button', { name: /Nuevo movimiento/ })
    .first()
    .click();
  const formulario = dialogo(page);
  await formulario.getByRole('tab', { name: 'Gasto', exact: true }).click();
  await formulario.locator('input[name=description]').fill(descripcion);
  await formulario.locator('input[name=amount]').fill('18000');
  await elegir(formulario, 'Categoría', nombres.mercado);
  const actualizacion = page.waitForResponse(
    (respuesta) =>
      respuesta.url() === apiUrl + '/api/v1/movements/search' &&
      respuesta.request().method() === 'POST' &&
      respuesta.ok(),
  );
  await formulario.locator('[data-tour=form-guardar]').click();
  await expect(formulario).toBeHidden();
  await actualizacion;
  await expect(page.getByRole('row').filter({ hasText: descripcion })).toBeVisible();
});
