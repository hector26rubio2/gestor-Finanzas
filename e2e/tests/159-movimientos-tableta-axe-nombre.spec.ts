import { analizarAxe } from '../support/auditoria';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Nombre accesible de botones en tabla Movimientos ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
    test('el nombre accesible incluye todo el texto visible y Axe no detecta graves', async ({ page }) => {
      await ir(page, 'movements');
      const fila = page.locator('[data-slot=abrir-fila-movimiento-tableta]').first();
      await expect(fila).toBeVisible();
      const texto = (await fila.innerText()).trim().replace(/\s+/g, ' ');
      expect(texto.length).toBeGreaterThan(0);
      await expect(fila).toHaveAccessibleName(texto);
      const graves = (await analizarAxe(page)).filter((h) => h.impacto === 'serious' || h.impacto === 'critical');
      expect(graves).toEqual([]);
    });
  });
}
