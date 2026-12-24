import { expect, test } from '../support/fixtures';
import { apiUrl } from '../support/entorno';
import { nombres } from '../support/semilla';
import { ir } from '../support/ui';

test('Personas comparte directorio e inspector en Escritorio y Ultrawide', async ({ page }) => {
  test.skip(
    !/^finanzas_e2e_personas_escritorio_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
      new URL(apiUrl).hostname !== 'localhost',
    'Usa solo datos ficticios en base local aislada',
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
    [2560, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await ir(page, 'people');
    const ultra = width === 2560;
    const vista = page.locator(ultra ? '[data-slot=personas-ultra]' : '[data-slot=personas-escritorio]');
    const directorio = vista.locator(ultra ? '[data-slot=lista-de-personas]' : '[data-slot=directorio-de-personas]');
    const desplazable = ultra ? directorio : directorio.locator('[data-slot=scroll-directorio-personas]');
    const ficha = vista.locator('[data-slot=panel-de-ficha]');
    await expect(directorio).toBeVisible();
    await expect(vista.locator('[data-slot=grafica-de-saldos]')).toBeVisible();
    const [boxDirectorio, boxFicha] = await Promise.all([directorio.boundingBox(), ficha.boundingBox()]);
    expect(boxDirectorio!.x + boxDirectorio!.width).toBeLessThan(boxFicha!.x);
    await expect.poll(() => desplazable.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await directorio.getByRole('searchbox').or(directorio.getByRole('textbox')).fill(nombres.persona);
    const persona = directorio.locator('[data-slot=fila-de-persona]').filter({ hasText: nombres.persona });
    await expect(persona).toHaveCount(1);
    await persona.click();
    await expect(ficha.getByRole('heading', { name: nombres.persona, exact: true })).toBeVisible();
    await expect(ficha.locator('[data-slot=historial-de-persona]')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.reload();
    await expect(directorio).toBeVisible();
  }
});
