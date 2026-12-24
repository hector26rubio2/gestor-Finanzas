import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Ventana de Nuevo movimiento ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
    test('cabe en la pantalla, mantiene las acciones a la vista y conserva la lista', async ({ page }) => {
      await ir(page, 'movements');
      const ruta = page.url();
      const lista = page.locator('[data-slot=lista-de-movimientos]');
      await expect(lista).toBeVisible();
      await page.locator('[data-tour=nuevo-movimiento]').tap();
      const ventana = page
        .getByRole('dialog', { name: 'Nuevo movimiento' })
        .filter({ has: page.locator('[data-slot=formulario-de-movimiento]') });
      await expect(ventana).toBeVisible();
      await ventana.getByRole('tab', { name: 'Gasto', exact: true }).tap();
      await expect
        .poll(async () => {
          const caja = (await ventana.boundingBox())!;
          return caja.x >= 0 && caja.y >= 0 && caja.x + caja.width <= width && caja.y + caja.height <= height;
        })
        .toBe(true);
      const cuerpo = ventana.locator('[data-slot=cuerpo-de-hoja]');
      const guardar = ventana.locator('button[type=submit]');
      const cancelar = ventana.getByRole('button', { name: 'Cancelar', exact: true });
      await expect(guardar).toBeInViewport({ ratio: 1 });
      await expect(cancelar).toBeInViewport({ ratio: 1 });
      await cuerpo.evaluate((el) => (el.scrollTop = el.scrollHeight));
      await expect(guardar).toBeInViewport({ ratio: 1 });
      await expect(cancelar).toBeInViewport({ ratio: 1 });
      await ventana.getByRole('button', { name: 'Cerrar panel', exact: true }).tap();
      await expect(ventana).toHaveCount(0);
      await expect(page).toHaveURL(ruta);
      await expect(lista).toBeVisible();
    });
  });
}
