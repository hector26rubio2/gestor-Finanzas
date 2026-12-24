import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Panel lateral de Nuevo movimiento ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
    test('se ancla al borde correcto, usa scroll interno y conserva la vista', async ({ page }) => {
      await ir(page, 'movements');
      const ruta = page.url();
      const abrir = page.locator('[data-tour=nuevo-movimiento]');
      const tabla = page.locator('[data-slot=tabla-movimientos-estandar] table');
      await expect(tabla).toBeVisible();
      const anchoTabla = (await tabla.boundingBox())!.width;
      await abrir.tap();
      const panel = page
        .locator('[data-superficie=hoja]')
        .filter({ has: page.locator('[data-slot=formulario-de-movimiento]') });
      await expect(panel).toBeVisible();
      const vertical = height > width;
      await expect(panel).toHaveAttribute('data-side', vertical ? 'bottom' : 'right');
      await expect(page.locator('[data-superficie=dialogo]')).toHaveCount(0);
      // Héctor eligió explícitamente «El adaptable»: altura por contenido con límite,
      // no una hoja fija al 86 % ni a toda la altura.
      const comprobarAnclaje = async () => {
        await expect
          .poll(async () => {
            const box = (await panel.boundingBox())!;
            return vertical
              ? Math.max(
                  Math.abs(box.x),
                  Math.abs(box.width - width),
                  Math.abs(box.y + box.height - height),
                  Math.max(0, box.height - height * 0.86),
                )
              : Math.max(
                  Math.abs(box.x + box.width - width),
                  Math.abs(box.y + box.height / 2 - height / 2),
                  Math.max(0, box.height - height),
                );
          })
          .toBeLessThanOrEqual(2);
        const box = (await panel.boundingBox())!;
        expect(box.height).toBeGreaterThan(0);
        expect(await panel.evaluate((el) => (el as HTMLElement).style.height)).toBe('fit-content');
        expect(await panel.evaluate((el) => (el as HTMLElement).style.maxHeight)).toBe(vertical ? '86dvh' : '100dvh');
        return box;
      };
      const inicial = await comprobarAnclaje();
      expect(inicial.height).toBeLessThan(vertical ? height * 0.86 : height);
      expect((await panel.boundingBox())!.width).toBeCloseTo(vertical ? width : 672, 0);
      expect((await tabla.boundingBox())!.width).toBeCloseTo(anchoTabla, 0);
      await panel.getByRole('tab', { name: 'Gasto', exact: true }).tap();
      const gasto = await comprobarAnclaje();
      console.info('[PANEL-ADAPTABLE] 160 %sx%s inicial=%j gasto=%j', width, height, inicial, gasto);
      const cuerpo = panel.locator('[data-slot=cuerpo-de-hoja]');
      await expect(cuerpo).toHaveCSS('overflow-y', 'auto');
      const guardar = panel.locator('button[type=submit]');
      const cancelar = panel.getByRole('button', { name: 'Cancelar', exact: true });
      await expect(guardar).toBeInViewport({ ratio: 1 });
      await expect(cancelar).toBeInViewport({ ratio: 1 });
      await cuerpo.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
      });
      await expect(guardar).toBeInViewport({ ratio: 1 });
      await expect(cancelar).toBeInViewport({ ratio: 1 });
      await expect(page).toHaveURL(ruta);
      await panel.getByRole('button', { name: 'Cerrar panel', exact: true }).tap();
      await expect(panel).toHaveCount(0);
      await expect(page).toHaveURL(ruta);
      await expect(tabla).toBeVisible();
    });
  });
}
