import { expect, test } from '../support/fixtures';
import { identificadorDeCorrida } from '../support/entorno';
import { atajo, ir } from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Alta lateral de categoría en Tableta ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });

    test('crea categoría con icono desde + y conserva el borrador de gasto', async ({ page }) => {
      await ir(page, 'movements');
      await atajo(page, 'n', 'g');
      const cuerpo = page.locator('[data-slot=formulario-de-movimiento]');
      const descripcion = cuerpo.locator('input[name=description]');
      await descripcion.fill('Borrador de gasto sin enviar');
      const categoria = cuerpo.locator('[data-slot=abrir-categorias-movimiento]');
      const alta = cuerpo.locator('[data-slot=abrir-alta-categoria-movimiento]');
      const opciones = page.locator('[data-slot=categorias-movimiento-popover]');
      const altaPopup = page.locator('[data-slot=alta-categoria-movimiento]');
      await expect(alta).toBeVisible();
      const posicion = async () => {
        const [campo, formulario] = await Promise.all([descripcion.boundingBox(), cuerpo.boundingBox()]);
        return { x: campo!.x - formulario!.x, y: campo!.y - formulario!.y };
      };
      const antes = await posicion();
      const ubicacionCategoria = (await categoria.boundingBox())!;
      const ubicacionAlta = (await alta.boundingBox())!;
      expect(ubicacionAlta.x).toBeGreaterThanOrEqual(ubicacionCategoria.x + ubicacionCategoria.width - 1);
      expect(ubicacionAlta.y).toBeCloseTo(ubicacionCategoria.y, 0);
      await categoria.tap();
      await expect(opciones).toBeVisible();
      await expect(opciones.locator('[data-tour=form-categoria-nueva]')).toHaveCount(0);
      await opciones.locator('[data-slot=cerrar-categorias-movimiento]').tap();
      await alta.tap();
      await expect(altaPopup).toBeVisible();
      await expect(opciones).toHaveCount(0);
      const posicionPopup = (await altaPopup.boundingBox())!;
      expect(posicionPopup.y + posicionPopup.height).toBeLessThanOrEqual(ubicacionAlta.y + 1);
      expect(posicionPopup.x).toBeGreaterThanOrEqual(0);
      expect(posicionPopup.x + posicionPopup.width).toBeLessThanOrEqual(width + 1);
      await altaPopup.locator('[data-slot=cerrar-alta-categoria-movimiento]').tap();
      await expect(altaPopup).toHaveCount(0);
      await expect(alta).toBeFocused();

      await alta.tap();
      const nombre = 'E2E icono cafe ' + width + ' ' + identificadorDeCorrida;
      await altaPopup.locator('input[name=nuevaCategoria]').fill(nombre);
      const color = altaPopup.locator('[data-slot=color-alta-categoria-movimiento]');
      await expect(color).toHaveValue('#64748b');
      if (width === 1024) {
        await color.fill('#a855f7');
        await expect(color).toHaveValue('#a855f7');
      }
      await altaPopup.getByRole('searchbox').fill('coffee');
      const icono = altaPopup.getByRole('button', { name: 'coffee', exact: true });
      await icono.tap();
      await expect(icono).toHaveAttribute('aria-pressed', 'true');
      const escritura = page.waitForResponse((respuesta) => {
        return (
          respuesta.request().method() === 'POST' &&
          /\/categor(?:y|ies|ias)\/?$/i.test(new URL(respuesta.url()).pathname)
        );
      });
      await altaPopup.locator('[data-slot=guardar-alta-categoria-movimiento]').tap();
      const respuesta = await escritura;
      expect(respuesta.ok()).toBeTruthy();
      await expect(altaPopup).toHaveCount(0);
      await expect(cuerpo.getByRole('radio', { name: nombre, exact: true })).toHaveAttribute('aria-checked', 'true');
      await expect(descripcion).toHaveValue('Borrador de gasto sin enviar');
      const despues = await posicion();
      expect(despues.x).toBeCloseTo(antes.x, 0);
      expect(despues.y).toBeCloseTo(antes.y, 0);

      await page.reload();
      await atajo(page, 'n', 'g');
      await categoria.tap();
      const creada = opciones.getByRole('radio', { name: nombre, exact: true });
      await expect(creada).toBeVisible();
      await expect(creada.locator('svg path[d="M10 2v2"]')).toHaveCount(1);
      await expect(creada.locator('fin-icono-de-movimiento > span')).toHaveCSS(
        'color',
        width === 1024 ? 'rgb(168, 85, 247)' : 'rgb(100, 116, 139)',
      );
    });
  });
}
