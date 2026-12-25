import { identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { paginaComo } from '../support/roles';
import { nombres } from '../support/semilla';
import { atajo, buscarMovimientos, dialogo, elegir, elegirPendientes, ir } from '../support/ui';

test.describe('Registrar sin conexión', () => {
  test('SYNC-01 lo registrado sin red se guarda, se envía solo y aparece en la otra sesión', async ({
    page,
    context,
    browser,
    vigilancia,
  }) => {
    const descripcion = `E2E sin red ${identificadorDeCorrida}`;
    const { page: otraSesion, cerrar } = await paginaComo(browser, 'superadmin');
    try {
      await ir(otraSesion, 'movements');
      await ir(page, 'movements');
      await atajo(page, 'n', 'g');
      const formulario = dialogo(page);
      await formulario.locator('input[name=amount]').fill('12345');
      await elegir(formulario, 'Categoría:', nombres.mercado);
      await elegirPendientes(formulario);
      await formulario.locator('input[name=description]').fill(descripcion);

      await context.setOffline(true);
      await expect(formulario.locator('input[name=description]')).toHaveValue(descripcion);
      await formulario.locator('button[type=submit]').click();
      await expect(formulario).toBeHidden();
      await expect(page.getByTestId('aviso-por-enviar')).toContainText('1');
      await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Guardado en este equipo' })).toBeVisible();
      expect(await buscarMovimientos(otraSesion, descripcion)).toHaveLength(0);

      await context.setOffline(false);
      await expect(page.getByTestId('aviso-por-enviar')).toHaveCount(0, { timeout: 20_000 });
      await expect(otraSesion.getByText(descripcion).first()).toBeVisible({ timeout: 20_000 });
      await expect(page.getByText(descripcion).first()).toBeVisible({ timeout: 20_000 });
      expect(await buscarMovimientos(page, descripcion)).toHaveLength(1);
    } finally {
      vigilancia.aceptarErroresEsperados();
      await cerrar();
    }
  });

  test('SYNC-02 si la respuesta se pierde, el reenvío no duplica', async ({ page, vigilancia }) => {
    const descripcion = `E2E respuesta perdida ${identificadorDeCorrida}`;
    await ir(page, 'movements');
    await page.route('**/api/v1/movements', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      await route.fetch();
      await route.abort('failed');
    });
    await atajo(page, 'n', 'g');
    const formulario = dialogo(page);
    await formulario.locator('input[name=amount]').fill('54321');
    await elegir(formulario, 'Categoría:', nombres.mercado);
    await elegirPendientes(formulario);
    await formulario.locator('input[name=description]').fill(descripcion);
    const reenvio = page.waitForResponse((respuesta) => respuesta.url().endsWith('/api/v1/sync/movements'));
    await formulario.locator('button[type=submit]').click();
    await expect(formulario).toBeHidden();
    expect((await reenvio).ok()).toBe(true);
    await expect(page.getByTestId('aviso-por-enviar')).toHaveCount(0);
    expect(await buscarMovimientos(page, descripcion)).toHaveLength(1);
    vigilancia.aceptarErroresEsperados();
  });
});
