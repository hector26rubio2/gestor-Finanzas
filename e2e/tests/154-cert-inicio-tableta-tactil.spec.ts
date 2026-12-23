import {
  analizarAxe,
  bordesDeControlDebiles,
  desbordeHorizontal,
  objetivosTactilesMenores,
  textosMenores,
} from '../support/auditoria';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Certificar Inicio tactile ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true });
    for (const [ruta, vista] of [
      ['resumen', 'fin-inicio-tableta'],
      ['tablero', '[data-slot=explorar-tableta]'],
      ['estadistica', '[data-slot=inicio-estadistica]'],
    ] as const) {
      test(ruta + ': tacto, contraste y desborde', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await ir(page, 'dashboard?vista=' + ruta);
        await expect(page.locator(vista)).toBeVisible();
        await expect(page.locator('hlm-spinner, .animate-spin')).toHaveCount(0);
        await page.waitForLoadState('networkidle');
        const desborde = await desbordeHorizontal(page);
        expect.soft(desborde.scroll, 'desborde horizontal').toBeLessThanOrEqual(desborde.vista + 1);
        expect.soft(await objetivosTactilesMenores(page), 'objetivos tactiles').toEqual([]);
        expect.soft(await textosMenores(page), 'texto legible').toEqual([]);
        expect.soft(await bordesDeControlDebiles(page), 'bordes de control').toEqual([]);
        expect
          .soft(
            (await analizarAxe(page)).filter((hallazgo) => ['serious', 'critical'].includes(hallazgo.impacto ?? '')),
            'axe grave o critico',
          )
          .toEqual([]);
      });
    }
  });
}
