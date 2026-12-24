import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

for (const [width, height, side] of [
  [768, 1024, 'bottom'],
  [1024, 768, 'right'],
] as const) {
  test('Agregar gráfica abre un panel en Tableta ' + side, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ir(page, 'dashboard?vista=estadistica');
    const trigger = page.locator('[data-slot=estadistica-agregar-grafica]');
    await trigger.click();
    const dialogo = page.getByRole('dialog', { name: 'Agregar gráfica' });
    const panel = dialogo.locator('[data-slot=panel-creador-grafica-tableta]');
    await expect(panel).toBeVisible();
    const cuerpo = panel.locator('[data-slot=cuerpo-creador-grafica]');
    await expect.poll(() => cuerpo.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
    const campos = panel.locator('input:not([type=hidden]), [data-slot=select-trigger]');
    expect(
      await campos.evaluateAll((items) =>
        items.every((item) => {
          const marco = item.closest('label');
          if (!marco || !item.getClientRects().length) return true;
          const a = item.getBoundingClientRect(),
            b = marco.getBoundingClientRect();
          return a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
        }),
      ),
    ).toBe(true);
    const distribucion = panel.locator('[data-tour=widget-ancho] [data-slot=select-trigger]');
    await expect(distribucion).toHaveCSS('cursor', 'pointer');
    await expect(panel.locator('input[name=widgetTitle]')).toHaveCSS('cursor', 'text');
    await expect(panel).toHaveAttribute('data-side', side);
    const box = (await panel.boundingBox())!;
    expect(Math.abs(box.x + box.width - width)).toBeLessThanOrEqual(12);
    expect(Math.abs(box.y + box.height - height)).toBeLessThanOrEqual(12);
    if (side === 'right') {
      expect(box.x).toBeGreaterThan(0);
      expect(box.y).toBeLessThanOrEqual(12);
    } else {
      expect(box.x).toBeLessThanOrEqual(1);
      expect(box.y).toBeGreaterThan(0);
    }
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(trigger).toBeFocused();

    await trigger.click();
    await panel.getByRole('radio', { name: 'Banda histórica de compras' }).click();
    const titulo = 'Gráfica del panel ' + side;
    await panel.locator('input[name="widgetTitle"]').fill(titulo);
    const guardado = page.waitForResponse(
      (r) => r.ok() && r.request().method() === 'PUT' && r.url().endsWith('/preferences/dashboard-layout'),
    );
    await panel.getByRole('button', { name: 'Agregar widget' }).click();
    await guardado;
    await expect(panel).toHaveCount(0);
    await expect(page.locator('[data-slot=estadistica-coleccion]').getByText(titulo, { exact: true })).toBeVisible();
  });
}

test('Escritorio conserva el modal al agregar una gráfica', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ir(page, 'dashboard?vista=estadistica');
  await page.locator('[data-slot=estadistica-agregar-grafica]').click();
  await expect(page.getByRole('dialog', { name: 'Agregar gráfica' })).toBeVisible();
  await expect(page.locator('[data-slot=panel-creador-grafica-tableta]')).toHaveCount(0);
});
