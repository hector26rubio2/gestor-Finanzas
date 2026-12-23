import { expect, test } from '../support/fixtures';
import { atajo, ir } from '../support/ui';

for (const [width, height, titulo] of [
  [768, 1024, 'Tableta vertical'],
  [1024, 768, 'Tableta horizontal'],
  [1440, 900, 'Escritorio'],
  [2560, 1080, 'Ultrawide'],
] as const) {
  test.describe('Recurrentes flotante · ' + titulo, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 1200 });
    test('abre sin activar regla, conserva el borrador y no escribe sin guardar', async ({ page }) => {
      await ir(page, 'movements');
      await atajo(page, 'n', 'g');
      const boton = page.locator('[data-slot=abrir-recurrentes-flotante]:visible');
      const movimiento = boton.locator('xpath=ancestor::form[1]');
      const descripcion = page
        .locator('[data-tour=form-descripcion]:visible input, [data-tour=form-descripcion]:visible textarea')
        .first();
      await descripcion.fill('Borrador recurrente ' + width);
      await boton.click({ trial: true });
      const estadoInicial = (await boton.textContent())?.trim();
      const cajaInicial = (await movimiento.boundingBox())!;
      const modales = await page.locator('[aria-modal=true]:visible').count();
      const escrituras: string[] = [];
      page.on('request', (req) => {
        const url = new URL(req.url()).pathname;
        if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method()) && /movements|recurr|schedule/i.test(url))
          escrituras.push(url);
      });
      const panel = page.locator('[data-slot=recurrentes-flotante]');
      await boton.click();
      await expect(panel).toBeVisible();
      await expect(page.locator('[aria-modal=true]:visible')).toHaveCount(modales);
      await expect(boton).toContainText(estadoInicial!);
      await expect(panel.locator('[data-tour=form-frecuencia]')).toHaveCount(0);
      const cajaAbierta = (await movimiento.boundingBox())!;
      for (const eje of ['x', 'y', 'width', 'height'] as const) {
        expect(Math.abs(cajaInicial[eje] - cajaAbierta[eje]), 'geometría del movimiento: ' + eje).toBeLessThanOrEqual(
          2,
        );
      }
      const regla = panel.locator('[data-tour=form-recurrente-regla] [data-slot=select-trigger]');
      await regla.click();
      await page.getByRole('option', { name: /^Sí$/i }).click();
      const frecuencia = panel.locator('[data-tour=form-frecuencia] [data-slot=select-trigger]');
      await expect(frecuencia).toBeVisible();
      await frecuencia.click();
      await page.getByRole('option', { name: /^Mensual$/i }).click();
      await expect(frecuencia).toContainText(/Mensual/i);
      await panel.locator('[data-slot=cerrar-recurrentes-flotante]').click();
      await expect(panel).toBeHidden();
      await expect(boton).toBeFocused();
      await expect(boton).toContainText(/Sí/i);
      await expect(descripcion).toHaveValue('Borrador recurrente ' + width);
      await boton.click();
      await expect(frecuencia).toContainText(/Mensual/i);
      await frecuencia.press('Escape');
      await expect(panel).toBeHidden();
      await expect(movimiento).toBeVisible();
      await expect(boton).toBeFocused();
      expect(escrituras).toEqual([]);
    });
  });
}
