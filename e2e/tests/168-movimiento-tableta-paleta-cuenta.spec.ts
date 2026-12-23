import { expect, test } from '../support/fixtures';
import { atajo, ir } from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Paleta adaptable de Nueva cuenta ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
    test('encaja tres o cuatro colores según el panel y mantiene una fila', async ({ page }) => {
      await ir(page, 'movements');
      await atajo(page, 'n', 'g');
      await page.locator('[data-tour=form-cuenta]:visible [data-tour=form-cuenta-nueva]').tap();
      const cuenta = page.locator('[data-slot=cuenta-al-vuelo-flotante]');
      const paleta = cuenta.locator('[data-slot=colores-de-cuenta]');
      const pista = paleta.locator('[data-slot=carrusel-pista]');
      const puntos = paleta.locator('[data-slot=carrusel-punto]');
      const colores = paleta.locator('[data-slot=opcion-de-color-cuenta]');
      await expect(paleta).toBeVisible();
      await expect(colores).toHaveCount(6);
      await expect(puntos).toHaveCount(3);
      await expect(pista).toHaveCSS('scrollbar-width', 'none');
      const alto = (await paleta.boundingBox())!.height;

      const encajados = () =>
        pista.evaluate((contenedor) => {
          const limite = contenedor.getBoundingClientRect();
          const botones = [...contenedor.querySelectorAll('[data-slot=opcion-de-color-cuenta]')].map((e) =>
            e.getBoundingClientRect(),
          );
          const visibles = botones.filter((r) => r.left >= limite.left - 1 && r.right <= limite.right + 1);
          return {
            cantidad: visibles.length,
            unaFila: Math.max(...visibles.map((r) => r.top)) - Math.min(...visibles.map((r) => r.top)) <= 1,
            objetivosTactiles: visibles.every((r) => r.height >= 44),
          };
        });
      for (const [ancho, cantidad] of [
        [255, 3],
        [300, 4],
      ]) {
        await paleta.evaluate((elemento, px) => {
          elemento.style.width = px + 'px';
        }, ancho);
        await expect.poll(encajados).toEqual({ cantidad, unaFila: true, objetivosTactiles: true });
        expect((await paleta.boundingBox())!.height).toBeCloseTo(alto, 0);
      }
      await puntos.last().tap();
      await expect(puntos.last()).toHaveAttribute('aria-current', 'true');
      const ultimo = colores.last();
      await ultimo.tap();
      await expect(ultimo).toHaveAttribute('aria-pressed', 'true');
      await puntos.first().tap();
      await expect(puntos.first()).toHaveAttribute('aria-current', 'true');
      await puntos.last().tap();
      await expect(ultimo).toHaveAttribute('aria-pressed', 'true');
    });
  });
}
