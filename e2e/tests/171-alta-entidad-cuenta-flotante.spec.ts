import { expect, test } from '../support/fixtures';
import { identificadorDeCorrida } from '../support/entorno';
import { atajo, ir } from '../support/ui';

for (const [width, height, dispositivo] of [
  [768, 1024, 'Tableta vertical'],
  [1024, 768, 'Tableta horizontal'],
  [2560, 1080, 'Ultrawide'],
] as const) {
  test.describe('Alta de Entidad desde Cuenta o tarjeta - ' + dispositivo, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 1200 });

    test('el + ancla el formulario, selecciona la nueva entidad y conserva ambos borradores', async ({ page }) => {
      await ir(page, 'movements');
      await atajo(page, 'n', 'g');
      const cuentaDelMovimiento = page.locator('[data-tour=form-cuenta]:visible').first();
      const descripcion = page
        .locator('[data-tour=form-descripcion]:visible input, [data-tour=form-descripcion]:visible textarea')
        .first();
      await descripcion.fill('Borrador de gasto ' + width);
      await cuentaDelMovimiento.locator('[data-tour=form-cuenta-nueva]').click();

      const altaCuenta = page.locator('[data-slot=cuenta-al-vuelo-flotante]');
      const nombreCuenta = altaCuenta.locator('[data-tour=form-cuenta-nombre] input');
      await nombreCuenta.fill('Cuenta en edición ' + width);
      if (width === 2560) {
        await altaCuenta.locator('[data-tour=form-cuenta-tipo] [data-slot=select-trigger]').click();
        await page.getByRole('option', { name: /^Crédito$/i }).click();
      }
      const campoEntidad = altaCuenta.locator('[data-tour=form-cuenta-entidad]:visible');
      const plus = campoEntidad.locator('[data-slot=abrir-alta-entidad]');
      const entidad = page.locator('[data-slot=alta-entidad-flotante]');
      await plus.click({ trial: true });
      const modales = await page.locator('[aria-modal=true]:visible').count();
      const cajaCuentaAntes = (await altaCuenta.boundingBox())!;
      await plus.click();
      await expect(entidad).toBeVisible();
      await expect(altaCuenta).toBeVisible();
      await expect(page.locator('[aria-modal=true]:visible')).toHaveCount(modales);
      expect(await entidad.locator('form').evaluate((el) => el.parentElement?.closest('form') === null)).toBe(true);
      const cajaCuentaDespues = (await altaCuenta.boundingBox())!;
      for (const eje of ['x', 'y', 'width', 'height'] as const) {
        expect(Math.abs(cajaCuentaAntes[eje] - cajaCuentaDespues[eje]), 'geometría: ' + eje).toBeLessThanOrEqual(2);
      }
      await expect
        .poll(async () => {
          const b = (await plus.boundingBox())!;
          const p = (await entidad.boundingBox())!;
          const ancho = Math.min(b.x + b.width, p.x + p.width) - Math.max(b.x, p.x);
          const distancia = Math.min(Math.abs(p.y - b.y - b.height), Math.abs(b.y - p.y - p.height));
          return ancho >= Math.min(b.width, p.width) / 2 && distancia < 28;
        })
        .toBe(true);

      const nombreEntidad = entidad.locator('[data-slot=nombre-nueva-entidad]');
      const guardarEntidad = entidad.getByRole('button', { name: /^Guardar$/i });
      await expect(guardarEntidad).toBeDisabled();
      const nombre = 'Entidad flotante ' + width + ' ' + identificadorDeCorrida;
      await nombreEntidad.fill(nombre);
      await entidad.locator('[data-slot=cerrar-alta-entidad]').click();
      await expect(entidad).toBeHidden();
      await expect(altaCuenta).toBeVisible();
      await expect(plus).toBeFocused();
      await plus.click();
      await expect(nombreEntidad).toHaveValue(nombre);
      await nombreEntidad.press('Escape');
      await expect(entidad).toBeHidden();
      await expect(altaCuenta).toBeVisible();
      await expect(plus).toBeFocused();
      await plus.click();

      const solicitudes: string[] = [];
      page.on('request', (req) => {
        if (
          req.method() === 'POST' &&
          /\/api\/v1\/(?:accounts|cards|credit-cards|movements)\/?$/.test(new URL(req.url()).pathname)
        ) {
          solicitudes.push(req.url());
        }
      });
      await guardarEntidad.click();
      await expect(entidad).toBeHidden();
      await expect(altaCuenta).toBeVisible();
      await expect(campoEntidad.getByRole('combobox')).toHaveValue(nombre);
      await expect(nombreCuenta).toHaveValue('Cuenta en edición ' + width);
      await expect(descripcion).toHaveValue('Borrador de gasto ' + width);
      expect(solicitudes).toHaveLength(0);
    });
  });
}
