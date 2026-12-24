import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Apariencia Ultrawide muestra los ajustes junto al creador de temas', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'settings?section=appearance');
  const pantalla = page.locator('[data-slot="preferencias-ultra"]');
  const ajustes = pantalla.locator('[data-slot="ajuste-de-apariencia"]');
  const estudio = pantalla.locator('fin-theme-studio');
  for (const [width, height] of [
    [2560, 768],
    [2560, 1080],
    [3440, 1440],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(estudio).toBeVisible();
    await expect(ajustes.getByRole('button', { name: /Crear o editar mi tema/ })).toHaveCount(0);
    const [izquierda, derecha] = await Promise.all([ajustes.boundingBox(), estudio.boundingBox()]);
    expect(izquierda!.x + izquierda!.width).toBeLessThan(derecha!.x);
    expect(await pantalla.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await estudio.getByRole('button', { name: 'Terracota', exact: true }).click();
  await expect(
    estudio.locator('[data-slot="estudio-colores"] label').filter({ hasText: 'Principal' }).locator('input'),
  ).toHaveValue('#9a3412');
});

test('Crear tema en Escritorio cambia la vista previa al redondear', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await ir(page, 'settings?section=studio');
  const estudio = page.locator('fin-theme-studio');
  await expect(estudio.locator('input[name="themeName"]')).toBeVisible();
  await expect(estudio.locator('input[type="color"]')).toHaveCount(6);
  const radio = estudio.getByRole('slider');
  await radio.focus();
  await radio.press('Home');
  await radio.press('ArrowRight');
  await expect(radio).toHaveValue('1');
  await expect(estudio.getByRole('img', { name: 'Vista previa del tema' })).toHaveCSS('--radius', '1px');
  await expect(estudio.getByRole('button', { name: 'Guardar y aplicar' })).toBeVisible();
});

test('Apariencia en Escritorio cabe sin desborde horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 1718, height: 900 });
  await ir(page, 'settings?section=appearance');
  const panel = page.locator('[data-slot="preferencias-escritorio"]');
  await expect(panel.locator('[data-slot="ajuste-de-apariencia"]')).toBeVisible();
  await expect(panel.locator('fin-theme-preview')).toBeVisible();
  expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});
