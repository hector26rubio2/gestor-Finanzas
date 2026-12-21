import { apiUrl } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1718, height: 900 },
]) {
  test(`Datos y sesión ocupa el ancho de Escritorio a ${viewport.width} px`, async ({ page }) => {
    test.skip(
      !/^finanzas_e2e_prefs_datos_\d+$/.test(process.env.E2E_DB_NAME ?? '') || new URL(apiUrl).hostname !== 'localhost',
      'Solo datos ficticios en base de prueba local',
    );

    await page.setViewportSize(viewport);
    await ir(page, 'settings?section=data');
    const detalle = page.locator('[data-slot=preferencias-escritorio] [data-slot=columna-de-detalle]');
    const tarjeta = detalle.locator('[data-slot=seccion-de-datos] article');
    const titulo = tarjeta.getByRole('heading', { name: 'Sesión', exact: true });
    const cerrar = tarjeta.getByRole('button', { name: 'Cerrar sesión', exact: true });
    await expect(titulo).toBeVisible();
    await expect(cerrar).toBeEnabled();
    await cerrar.focus();
    await expect(cerrar).toBeFocused();

    const ancho = await detalle.evaluate((el) => el.clientWidth);
    const [panel, texto, accion] = await Promise.all([
      tarjeta.boundingBox(),
      titulo.boundingBox(),
      cerrar.boundingBox(),
    ]);
    expect(panel!.width).toBeGreaterThanOrEqual(ancho - 1);
    expect(accion!.x).toBeGreaterThan(panel!.x + panel!.width / 2);
    expect(Math.abs(accion!.y + accion!.height / 2 - (panel!.y + panel!.height / 2))).toBeLessThanOrEqual(2);
    expect(texto!.x + texto!.width).toBeLessThan(accion!.x);
    expect(
      await detalle.evaluate((el) => Math.max(el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight)),
    ).toBeLessThanOrEqual(1);
  });
}
