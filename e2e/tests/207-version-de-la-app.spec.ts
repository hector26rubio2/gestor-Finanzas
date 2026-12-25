import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1067, height: 560 },
  { width: 1366, height: 768 },
]) {
  test(`VER-01 Datos y sesión saluda, dice la versión y descarga la app de Android a ${viewport.width} px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await ir(page, 'settings?section=data');
    const tarjeta = page.locator('[data-slot=version-de-la-app]');
    await expect(tarjeta.getByRole('heading', { name: 'Hola' })).toBeVisible();
    await expect(tarjeta).toContainText(/Versión publicada el \d/);

    const descarga = page.waitForEvent('download');
    await tarjeta.getByRole('link', { name: 'Descargar app de Android (prueba)' }).click();
    expect((await descarga).suggestedFilename()).toBe('finanzas-prueba.apk');
  });
}
