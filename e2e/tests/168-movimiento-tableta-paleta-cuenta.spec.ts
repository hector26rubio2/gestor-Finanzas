import { expect, test } from '../support/fixtures';
import { atajo, ir } from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Paleta adaptable de Nueva cuenta ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
    test('muestra los seis colores completos y táctiles aunque el panel se estreche', async ({ page }) => {
      await ir(page, 'movements');
      await atajo(page, 'n', 'g');
      await page.locator('[data-tour=form-cuenta]:visible [data-tour=form-cuenta-nueva]').tap();
      const cuenta = page.locator('[data-slot=cuenta-al-vuelo-flotante]');
      const paleta = cuenta.locator('[data-slot=colores-de-cuenta]');
      const colores = paleta.locator('[data-slot=opcion-de-color-cuenta]');
      await expect(paleta).toBeVisible();
      await expect(colores).toHaveCount(6);

      const encajados = () =>
        paleta.evaluate((contenedor) => {
          const limite = contenedor.getBoundingClientRect();
          const botones = [...contenedor.querySelectorAll('[data-slot=opcion-de-color-cuenta]')].map((e) =>
            e.getBoundingClientRect(),
          );
          return {
            completos: botones.filter((r) => r.left >= limite.left - 1 && r.right <= limite.right + 1).length,
            objetivosTactiles: botones.every((r) => r.height >= 44 && r.width >= 44),
          };
        });
      for (const ancho of [255, 300]) {
        await paleta.evaluate((elemento, px) => {
          elemento.style.width = px + 'px';
        }, ancho);
        await expect.poll(encajados).toEqual({ completos: 6, objetivosTactiles: true });
      }
      const ultimo = colores.last();
      await ultimo.tap();
      await expect(ultimo).toHaveAttribute('aria-pressed', 'true');
      const primero = colores.first();
      await primero.tap();
      await expect(primero).toHaveAttribute('aria-pressed', 'true');
      await expect(ultimo).toHaveAttribute('aria-pressed', 'false');
    });
  });
}
