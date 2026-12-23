import { apiUrl, webUrl } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { generarNotificacionDeRoles } from '../support/notificaciones';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
]) {
  test(`Notificaciones Tableta ${width}x${height}: lectura, espacio y persistencia`, async ({
    page,
    vigilancia,
  }, testInfo) => {
    test.skip(
      !/^finanzas_e2e_tableta_avisos_[a-z0-9]+$/.test(process.env.E2E_DB_NAME ?? ''),
      'Requiere base sintética de Tableta.',
    );
    for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
    const vertical = height > width;
    await page.setViewportSize({ width, height });
    await generarNotificacionDeRoles(page);
    await page.goto('/notifications');

    const tableta = page.locator('[data-slot=notificaciones-tableta]');
    const bandeja = tableta.locator('[data-slot=bandeja-de-avisos]');
    const lectura = tableta.locator('[data-slot=lectura-persistente]');
    const filtros = bandeja.locator('[data-slot=barra-de-avisos]');
    const aviso = bandeja.locator('[data-slot=aviso-tableta]').first();
    await expect(aviso).toBeVisible();
    await expect(filtros).toBeVisible();
    await expect(tableta.locator('[data-slot=categorias-laterales]')).toBeHidden();
    expect(await tableta.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

    if (vertical) {
      await expect(lectura).toBeHidden();
      await aviso.click();
    }
    const detalle = vertical ? tableta.getByRole('dialog') : lectura;
    await expect(detalle).toBeVisible();
    await expect(detalle.locator('[data-slot=avisos-relacionados]')).toBeVisible();
    if (vertical) {
      await page.keyboard.press('Escape');
      await expect(detalle).toBeHidden();
      await aviso.click();
      await expect(detalle).toBeVisible();
    } else {
      expect((await bandeja.boundingBox())!.width).toBeGreaterThan(300);
    }
    await tableta.screenshot({ path: testInfo.outputPath(`notificaciones-${width}x${height}.png`) });

    const confirmar = page.waitForResponse((r) => /\/api\/v1\/notifications\/[^/]+\/read$/.test(r.url()) && r.ok());
    await detalle.getByRole('button', { name: /^Marcar como le.da:/ }).click();
    const marcada = await confirmar;
    const id = new URL(marcada.url()).pathname.split('/').at(-2);
    await expect
      .poll(async () => {
        const respuesta = await page.request.get(apiUrl + '/api/v1/notifications');
        expect(respuesta.ok()).toBe(true);
        return ((await respuesta.json()) as { id: string; readAt: string | null }[]).find((n) => n.id === id)?.readAt;
      })
      .toBeTruthy();
    expect(vigilancia.erroresDePagina).toEqual([]);
  });
}
