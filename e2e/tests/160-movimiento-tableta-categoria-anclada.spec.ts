import { expect, test } from '../support/fixtures';
import { identificadorDeCorrida } from '../support/entorno';
import { nombres } from '../support/semilla';
import { atajo, dialogo, esperarMovimiento, guardarMovimientoCompacto, ir } from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Categorías ancladas en Nuevo movimiento Tableta ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
    test('el popover no desplaza el formulario y conserva foco, selección y guardado', async ({ page, vigilancia }) => {
      await ir(page, 'movements');
      await atajo(page, 'n', 'g');
      const cuerpo = page.locator('[data-slot=formulario-de-movimiento]');
      const editor = cuerpo.locator('input[name=description]');
      const monto = cuerpo.locator('input[name=amount]');
      const abrir = cuerpo.locator('[data-slot=abrir-categorias-movimiento]');
      const categoria = page.locator('[data-slot=categorias-movimiento-popover]');
      await expect(abrir).toBeVisible();
      await expect(categoria).toHaveCount(0);
      const importe = (await monto.boundingBox())!;
      expect(importe.height).toBeGreaterThanOrEqual(44);
      expect(importe.height).toBeLessThanOrEqual(53);
      expect((await abrir.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await editor.fill('Borrador preservado');
      const antes = (await editor.boundingBox())!;
      await abrir.tap();
      await expect(categoria).toBeVisible();
      const alta = cuerpo.locator('[data-slot=abrir-alta-categoria-movimiento]');
      await expect(alta).toBeVisible();
      const despues = (await editor.boundingBox())!;
      expect(despues.x).toBeCloseTo(antes.x, 0);
      expect(despues.y).toBeCloseTo(antes.y, 0);
      const rect = (await categoria.boundingBox())!;
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(width + 1);
      await page.keyboard.press('Escape');
      await expect(categoria).toHaveCount(0);
      await expect(abrir).toBeFocused();
      await expect(editor).toHaveValue('Borrador preservado');
      await abrir.tap();
      const cerrar = categoria.locator('[data-slot=cerrar-categorias-movimiento]');
      await expect(cerrar).toBeVisible();
      await cerrar.tap();
      await expect(categoria).toHaveCount(0);
      await expect(abrir).toBeFocused();

      const descripcion = 'E2E categoria anclada ' + width + ' ' + identificadorDeCorrida;
      await guardarMovimientoCompacto(page, vigilancia, { monto: 14_000, descripcion, categoria: nombres.mercado });
      await esperarMovimiento(page, descripcion, 14_000);
    });
  });
}

for (const width of [1440, 2560]) {
  test('Categoría usa el mismo popover con X en escritorio ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await ir(page, 'movements');
    await atajo(page, 'n', 'g');
    const formulario = dialogo(page);
    const editor = formulario.locator('input[name=description]');
    await editor.fill('Borrador de escritorio');
    const control = page.locator('[data-slot=abrir-categorias-movimiento]');
    await control.click();
    const categoria = page.locator('[data-slot=categorias-movimiento-popover]');
    await expect(categoria).toBeVisible();
    const cerrar = categoria.locator('[data-slot=cerrar-categorias-movimiento]');
    await expect(cerrar).toBeVisible();
    await cerrar.click();
    await expect(categoria).toHaveCount(0);
    await expect(control).toBeFocused();
    await expect(editor).toHaveValue('Borrador de escritorio');
    await control.click();
    await categoria.getByRole('radio', { name: nombres.mercado, exact: true }).click();
    await expect(categoria).toHaveCount(0);
    await expect(control).toHaveAccessibleName('Categoría: ' + nombres.mercado);
  });
}
