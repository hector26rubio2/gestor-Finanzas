import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Inicio Tableta ' + width + '×' + height, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test('los movimientos recientes abren su detalle dentro de la pantalla', async ({ page }) => {
      await ir(page, 'dashboard?vista=resumen');
      const raiz = page.locator('fin-inicio-tableta');
      await expect(raiz).toBeVisible();
      await raiz.locator('[data-slot=recientes] button').filter({ hasText: /\$/ }).first().tap();
      const panel = page.locator('[data-superficie=inspector]');
      await expect(panel).toBeVisible();
      await expect
        .poll(async () => {
          const caja = (await panel.boundingBox())!;
          return caja.x >= width / 3 && caja.y >= 0 && caja.x + caja.width <= width && caja.y + caja.height <= height;
        })
        .toBe(true);
      await panel.getByRole('button', { name: 'Cerrar panel' }).tap();
      await expect(panel).toBeHidden();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      ).toBeLessThanOrEqual(1);
    });

    test('la etiqueta Estadística se lee completa antes y después de seleccionarla', async ({ page }) => {
      await ir(page, 'dashboard?vista=resumen');
      const selector = page.locator('fin-inicio-tableta [data-tour=dashboard-vista]');
      const etiqueta = selector.getByText('Estadística', { exact: true });
      const completa = () =>
        etiqueta.evaluate((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const texto = range.getBoundingClientRect();
          const boton = (el.closest('button,[role=tab],[role=radio]') ?? el).getBoundingClientRect();
          return (
            texto.width > 0 &&
            texto.left >= boton.left - 1 &&
            texto.right <= boton.right + 1 &&
            texto.right <= innerWidth + 1 &&
            (el.clientWidth === 0 || el.scrollWidth <= el.clientWidth + 1)
          );
        });
      await expect(etiqueta).toBeVisible();
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await expect.poll(completa).toBe(true);
      await etiqueta.tap();
      await expect(page.locator('fin-inicio-tableta fin-inicio-estadistica')).toBeVisible();
      await expect.poll(completa).toBe(true);
    });
  });
}
