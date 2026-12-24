import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Nuevo movimiento comparte distribución en Escritorio y Ultrawide', async ({ page }) => {
  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
    [2560, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await ir(page, 'dashboard?vista=resumen');
    const abrir = page.locator('[data-tour=nuevo-movimiento]');
    await abrir.click();
    const dialogo = page.locator('[data-superficie=dialogo]').getByRole('tab', { name: 'Gasto', exact: true });
    await dialogo.click();
    const panel = page.locator('[data-superficie=dialogo]');
    const campos = panel.locator('[data-slot=campos-del-movimiento]');
    await expect(campos).toHaveCSS('grid-template-columns', /^\d+(?:\.\d+)?px \d+(?:\.\d+)?px$/);
    await expect(campos.locator('[data-tour=form-monto] input[name=amount]')).toBeVisible();
    await expect(campos.locator('[data-slot=fecha-y-hora]').getByRole('button').first()).toBeVisible();
    const [principal, detalles, rect] = await Promise.all([
      campos.getByRole('region', { name: 'Importe y categoría' }).boundingBox(),
      campos.locator('section[aria-labelledby=seccion-detalles]').boundingBox(),
      panel.boundingBox(),
    ]);
    expect(detalles!.x).toBeGreaterThanOrEqual(principal!.x + principal!.width);
    expect(Math.abs(principal!.y - detalles!.y)).toBeLessThanOrEqual(1);
    expect(rect!.width).toBeGreaterThanOrEqual(760);
    expect(rect!.x).toBeGreaterThan(10);
    expect(rect!.x + rect!.width).toBeLessThan(width - 10);
    expect(await campos.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await expect(panel.locator('[data-tour=form-guardar]')).toBeVisible();
    await panel.getByRole('button', { name: /Cancelar/ }).click();
    await expect(panel).toBeHidden();
  }
});
