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
    const vista = page.locator(width === 2560 ? '[data-slot=personas-ultra]' : '[data-slot=personas-escritorio]');
    const directorio = vista.locator('[data-slot=directorio-personas-ultra]');
    const tabla = directorio.getByRole('table');
    const grafica = vista.locator('[data-slot=grafica-de-saldos]');
    await expect(tabla).toBeVisible();
    await expect(grafica).toBeVisible();
    const [boxTabla, boxGrafica] = await Promise.all([directorio.boundingBox(), grafica.boundingBox()]);
    expect(boxTabla!.x + boxTabla!.width).toBeLessThan(boxGrafica!.x);
    await expect
      .poll(() =>
        directorio.locator('[data-slot=scroll-directorio-personas]').evaluate((el) => el.scrollWidth - el.clientWidth),
      )
      .toBeLessThanOrEqual(1);
    const buscador = directorio.getByRole('searchbox').or(directorio.getByRole('textbox'));
    await buscador.fill(nombres.persona);
    const persona = tabla.locator('[data-slot=fila-de-persona]').filter({ hasText: nombres.persona });
    await expect(persona).toHaveCount(1);
    await persona.click();
    const panel = page.getByRole('dialog', { name: nombres.persona });
    await expect(panel.locator('[data-slot=inspector-persona-ultra]')).toBeVisible();
    await panel.getByRole('button', { name: 'Cerrar panel' }).click();
    await expect(panel).toBeHidden();
    await expect(tabla).toBeVisible();
    await page.reload();
    await expect(directorio).toBeVisible();
  }
});
