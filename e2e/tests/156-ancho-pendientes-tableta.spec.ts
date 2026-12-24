import { expect, test } from '../support/fixtures';
import { desplegarCompromisos, ir } from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
  [1440, 900],
] as const) {
  test('Corte de tarjeta desde Pendientes no hereda ancho de Escritorio ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() =>
      localStorage.setItem('fin.panel.anchos', JSON.stringify({ normal: 1000, amplio: 1000 })),
    );
    await ir(page, 'movements');
    const pendiente = page
      .locator('[data-slot=movimientos-compromisos]')
      .getByRole('button', { name: /Corte.*Visa Oro/ })
      .first();
    await desplegarCompromisos(page);
    await expect(pendiente).toBeVisible();
    const busqueda = page.locator('main input[type=search], main input[placeholder*="Buscar"]').first();
    await expect(busqueda).toBeVisible();
    const filtrados =
      width >= 1200
        ? null
        : page.waitForResponse(
            (r) => r.url().endsWith('/api/v1/movements/search') && r.request().method() === 'POST' && r.ok(),
          );
    await busqueda.fill('a');
    await filtrados;
    await expect(page.locator('main fin-table-zone[aria-busy=true]')).toHaveCount(0);
    const buscado = await busqueda.inputValue();
    await pendiente.scrollIntoViewIfNeeded();
    const ruta = page.url();
    const tabla = page.locator('[data-slot=lista-desplazable]:visible, [data-testid=table-scroll]:visible').first();
    const tieneTabla = (await tabla.count()) > 0;
    const scrollTabla = tieneTabla
      ? await tabla.evaluate((el) => {
          el.scrollTop = Math.min(80, Math.max(0, el.scrollHeight - el.clientHeight));
          return el.scrollTop;
        })
      : 0;
    const top = await page.evaluate(() => window.scrollY);
    await pendiente.click();
    await expect(page).toHaveURL(ruta);
    const panel = page
      .locator('[data-superficie=inspector]')
      .filter({ has: page.locator('app-inspector-panel-cuenta') });
    await expect(panel).toBeVisible();
    console.log('Ancho de inspector con preferencia de escritorio 1000px', width, await panel.boundingBox());
    if (width < 1200) {
      await expect
        .poll(async () => (await panel.boundingBox())!.width)
        .toBeLessThanOrEqual(width * (width === 768 ? 0.48 : 0.42) + 1);
    } else {
      await expect.poll(async () => (await panel.boundingBox())!.width).toBeCloseTo(1000, 0);
    }
    const rect = (await panel.boundingBox())!;
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width).toBeLessThanOrEqual(width + 1);
    await expect(panel.getByRole('button', { name: /Cerrar/ }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await panel
      .getByRole('button', { name: /Cerrar/ })
      .first()
      .click();
    await expect(panel).toHaveCount(0);
    await expect(page).toHaveURL(ruta);
    await expect(busqueda).toHaveValue(buscado);
    expect(await page.evaluate(() => window.scrollY)).toBe(top);
    if (tieneTabla) expect(await tabla.evaluate((el) => el.scrollTop)).toBe(scrollTabla);
  });
}
