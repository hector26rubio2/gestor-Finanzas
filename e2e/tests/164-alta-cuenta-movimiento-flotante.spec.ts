import { expect, test } from '../support/fixtures';
import { identificadorDeCorrida } from '../support/entorno';
import { atajo, ir } from '../support/ui';

for (const [width, height, dispositivo] of [
  [768, 1024, 'Tableta vertical'],
  [1024, 768, 'Tableta horizontal'],
  [1440, 900, 'Escritorio'],
  [2560, 1080, 'Ultrawide'],
] as const) {
  test.describe('Alta de Cuenta o tarjeta · ' + dispositivo, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 1200 });
    test('el + abre una superficie anclada y conserva el borrador', async ({ page }) => {
      await ir(page, 'movements');
      await atajo(page, 'n', 'g');
      const campo = page.locator('[data-tour=form-cuenta]:visible').first();
      const mas = campo.locator('[data-tour=form-cuenta-nueva]');
      const descripcion = page
        .locator('[data-tour=form-descripcion]:visible input, [data-tour=form-descripcion]:visible textarea')
        .first();
      await descripcion.fill('Borrador del gasto ' + width);
      const movimiento = campo.locator('xpath=ancestor::form[1]');
      await mas.click({ trial: true });
      const modales = await page.locator('[aria-modal=true]:visible').count();
      const cajaInicial = (await movimiento.boundingBox())!;
      const alta = page.locator('[data-slot=cuenta-al-vuelo-flotante]');
      await mas.click();
      const formularioCuenta = alta.locator('form');
      await expect(formularioCuenta).toBeVisible();
      await expect(page.locator('[aria-modal=true]:visible')).toHaveCount(modales);
      expect(await formularioCuenta.evaluate((el) => el.parentElement?.closest('form') === null)).toBe(true);
      const cajaAbierta = (await movimiento.boundingBox())!;
      for (const eje of ['x', 'y', 'width', 'height'] as const) {
        expect(Math.abs(cajaInicial[eje] - cajaAbierta[eje]), 'geometría: ' + eje).toBeLessThanOrEqual(2);
      }
      await expect
        .poll(async () => {
          const b = (await mas.boundingBox())!;
          const p = (await alta.boundingBox())!;
          const ancho = Math.min(b.x + b.width, p.x + p.width) - Math.max(b.x, p.x);
          const distancia = Math.min(Math.abs(p.y - b.y - b.height), Math.abs(b.y - p.y - p.height));
          return ancho >= Math.min(b.width, p.width) / 2 && distancia < 28;
        })
        .toBe(true);
      await alta.locator('[data-slot=cerrar-cuenta-al-vuelo-flotante]').click();
      await expect(alta).toBeHidden();
      await expect(mas).toBeFocused();
      await expect(descripcion).toHaveValue('Borrador del gasto ' + width);
      await mas.click();
      const nombre = alta.locator('[data-tour=form-cuenta-nombre] input');
      await expect(nombre).toBeVisible();
      await nombre.press('Escape');
      await expect(alta).toBeHidden();
      await expect(movimiento).toBeVisible();
      await mas.click();
      const guardar = alta.locator('[data-tour=form-cuenta-guardar]');
      const solicitudes: string[] = [];
      page.on('request', (req) => {
        if (
          req.method() === 'POST' &&
          /\/api\/v1\/(?:accounts|cards|credit-cards)\/?$/.test(new URL(req.url()).pathname)
        )
          solicitudes.push(req.url());
      });
      await guardar.click();
      await expect(nombre).toHaveAttribute('aria-invalid', 'true');
      expect(solicitudes).toHaveLength(0);
      const tarjeta = width === 2560;
      await alta.locator('[data-tour=form-cuenta-tipo] [data-slot=select-trigger]').click();
      await page.getByRole('option', { name: tarjeta ? /^Crédito$/i : /^Efectivo$/i }).click();
      if (tarjeta) {
        await expect(alta.locator('[data-tour=form-cuenta-cupo] input')).toBeVisible();
        await expect(alta.locator('[data-tour=form-cuenta-corte] input')).toBeVisible();
        await expect(alta.locator('[data-tour=form-cuenta-pago] input')).toBeVisible();
        await alta.locator('input[name="cuenta.limit"]').fill('5000000');
        await alta.locator('input[name="cuenta.cutDay"]').fill('20');
        await alta.locator('input[name="cuenta.dueDay"]').fill('5');
        await alta.locator('input[name="cuenta.monthlyRate"]').fill('2.11');
      }
      const nombreCuenta = 'Alta flotante ' + width + ' ' + identificadorDeCorrida;
      await nombre.fill(nombreCuenta);
      const creada = page.waitForResponse(
        (res) =>
          res.request().method() === 'POST' &&
          /\/api\/v1\/(?:accounts|cards|credit-cards)\/?$/.test(new URL(res.url()).pathname),
      );
      await guardar.click();
      expect((await creada).ok()).toBe(true);
      expect(solicitudes).toHaveLength(1);
      await expect(alta).toBeHidden();
      const selector = campo.locator('[data-slot=select-trigger]');
      await expect(selector).toContainText(nombreCuenta);
      await expect(selector).toBeFocused();
      await expect(descripcion).toHaveValue('Borrador del gasto ' + width);
      await expect(movimiento).toBeVisible();
    });
  });
}
