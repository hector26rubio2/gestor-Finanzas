import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Explorar y Estadística en Tableta ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test('reutiliza la composición de Escritorio y mantiene los controles táctiles', async ({ page }, info) => {
      await ir(page, 'dashboard?vista=tablero');
      const raiz = page.locator('fin-inicio-tableta');
      const explorar = raiz.locator('[data-slot=explorar-tableta]');
      await expect(explorar).toBeVisible();
      const selector = explorar.locator('fin-selector-de-tableros');
      const indicadores = explorar.locator('[data-slot=explorar-kpis]');
      const graficas = explorar.locator('[data-slot=tablero-grid]');
      const tabla = explorar.locator('[data-slot=tabla-explorar]');
      for (const parte of [selector, indicadores, graficas, tabla]) await expect(parte).toBeVisible();
      await expect(graficas.locator('fin-widget-card').first()).toBeVisible();
      const tops = await Promise.all(
        [selector, indicadores, graficas, tabla].map((parte) => parte.evaluate((el) => el.getBoundingClientRect().top)),
      );
      expect(tops).toEqual([...tops].sort((a, b) => a - b));
      const sinDesborde = () => raiz.evaluate((el) => el.scrollWidth - el.clientWidth);
      await expect.poll(sinDesborde).toBeLessThanOrEqual(1);
      await page.screenshot({ path: info.outputPath('tableta-explorar.png'), animations: 'disabled' });

      await raiz.locator('[data-tour=dashboard-vista]').getByText('Estadística', { exact: true }).tap();
      const panel = raiz.locator('[data-slot=inicio-estadistica]');
      await expect(panel).toBeVisible();
      await expect(panel.locator('[data-slot=estadistica-coleccion]')).toHaveClass(/estadistica-fluida/);
      const banda = panel.locator('[data-flow-id="estadistica:banda"] fin-chart-card > div');
      const tendencia = panel.locator('[data-flow-id="estadistica:tendencia"] fin-chart-card > div');
      await expect(banda).toBeVisible();
      await expect(tendencia).toBeVisible();
      await expect
        .poll(async () => {
          const a = (await banda.boundingBox())!;
          const b = (await tendencia.boundingBox())!;
          return Math.max(Math.abs(a.width - b.width), Math.abs(a.height - b.height), Math.abs(a.y - b.y));
        })
        .toBeLessThanOrEqual(1);
      await expect
        .poll(() =>
          tendencia.evaluate((card) => {
            const cuerpo = card.querySelector('fin-chart, fin-grafica-fantasma');
            if (!cuerpo) return Infinity;
            const borde =
              card.getBoundingClientRect().bottom -
              parseFloat(getComputedStyle(card).paddingBottom) -
              parseFloat(getComputedStyle(card).borderBottomWidth);
            return Math.abs(borde - cuerpo.getBoundingClientRect().bottom);
          }),
        )
        .toBeLessThanOrEqual(2);
      const historial = panel.locator('[data-slot=caja-estadistica-History]');
      const seis = historial.getByRole('button', { name: /^6 mes/ });
      await seis.tap();
      await expect(seis).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(sinDesborde).toBeLessThanOrEqual(1);
      await page.screenshot({ path: info.outputPath('tableta-estadistica.png'), animations: 'disabled' });
    });
  });
}
