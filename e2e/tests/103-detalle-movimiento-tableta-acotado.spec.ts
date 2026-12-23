import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Detalle acotado en Tableta ' + width + '×' + height, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test('Inicio deja más de media pantalla libre aunque Escritorio guarde un inspector más ancho', async ({
      page,
    }) => {
      await page.addInitScript(() => {
        localStorage.setItem('fin.panel.anchos', JSON.stringify({ normal: 1000 }));
      });
      await ir(page, 'dashboard?vista=resumen');
      const plegable = page
        .getByRole('region', { name: 'Movimientos recientes' })
        .getByRole('button', { name: 'Movimientos recientes', exact: true });
      if (width === 768 && (await plegable.getAttribute('aria-expanded')) === 'false') {
        await plegable.tap();
      }
      const boton = page.locator('fin-inicio-tableta [data-slot=fila-de-reciente] button').first();
      await expect(boton).toBeVisible();
      await boton.tap();
      const inspector = page.locator('[data-superficie=inspector][data-compacto-tableta]');
      await expect(inspector).toBeVisible();
      await expect(inspector.getByRole('separator')).toHaveCount(0);
      await expect(inspector.locator('ng-scrollbar')).toBeVisible();
      await expect
        .poll(async () => {
          const caja = await inspector.boundingBox();
          return (
            !!caja &&
            caja.x >= width / 2 &&
            caja.y >= 6 &&
            caja.y + caja.height <= height - 6 &&
            caja.x + caja.width <= width + 1
          );
        })
        .toBe(true);
      expect((await inspector.boundingBox())!.width).toBeGreaterThanOrEqual(320);
      await expect(inspector.locator('[data-form-body] strong').first()).toBeVisible();
      await inspector.locator('header button').tap();
      await expect(inspector).not.toBeVisible();
    });

    test('Movimientos conserva lista y mantiene el detalle dentro de su espacio', async ({ page }) => {
      await ir(page, 'movements');
      const zona =
        width === 768
          ? page.locator('[data-slot=movimientos-vertical]')
          : page.locator('[data-slot=movimientos-horizontal]');
      const fila = zona.locator('tr:has([data-slot=abrir-fila-movimiento-tableta])').first();
      await expect(fila).toBeVisible();
      const tabla = zona.getByTestId('table-scroll');
      const anchoAntes = (await tabla.boundingBox())!.width;
      await fila.tap();
      const detalle =
        width === 768
          ? zona.locator('[data-slot=panel-lateral]')
          : zona.locator('[data-slot=zona-detalle]').getByRole('complementary');
      await expect(detalle).toBeVisible();
      await expect
        .poll(async () => {
          const caja = await detalle.boundingBox();
          return (
            !!caja &&
            caja.x >= width / 2 &&
            caja.y >= 0 &&
            caja.x + caja.width <= width + 1 &&
            Math.min(caja.height, 20) + caja.y <= height
          );
        })
        .toBe(true);
      await expect(fila).toBeVisible();
      expect((await tabla.boundingBox())!.width).toBeCloseTo(anchoAntes, 0);
      if (width !== 768) {
        const lista = zona.locator('[data-slot=zona-lista]');
        const dialogo = zona.getByRole('dialog');
        await expect(lista).toHaveAttribute('inert', '');
        await expect(dialogo).toHaveAttribute('aria-modal', 'true');
        await expect(detalle).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(dialogo).toHaveCount(0);
        await expect(lista).not.toHaveAttribute('inert', '');
        await expect(fila.locator('[data-slot=abrir-fila-movimiento-tableta]')).toBeFocused();
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      ).toBeLessThanOrEqual(1);
    });
  });
}
