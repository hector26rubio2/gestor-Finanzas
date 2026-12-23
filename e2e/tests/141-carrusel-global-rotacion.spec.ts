import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('los puntos de Escritorio rotan cada seis segundos y pausan al interactuar', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 980 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install();
  await ir(page, 'dashboard?vista=resumen');
  const carrusel = page.locator('[data-slot=carrusel-resumen-escritorio]');
  const pista = carrusel.locator('[data-slot=carrusel-pista]');
  await expect(pista).toBeInViewport();
  await expect(carrusel.locator('[data-slot=carrusel-controles]')).toBeVisible();
  const activo = () => carrusel.locator('[data-slot=carrusel-punto][aria-current=true]').getAttribute('aria-label');
  const inicial = await activo();
  await page.clock.fastForward(6300);
  await expect.poll(activo).not.toBe(inicial);
  await expect
    .poll(() => pista.evaluate((el) => el.scrollWidth - el.clientWidth - el.scrollLeft))
    .toBeLessThanOrEqual(2);
  await pista.dispatchEvent('pointerdown', { pointerType: 'touch' });
  const presionado = await activo();
  await page.clock.fastForward(6400);
  expect(await activo()).toBe(presionado);
  await pista.dispatchEvent('pointerup', { pointerType: 'touch', bubbles: true });
  await page.clock.fastForward(6300);
  await expect.poll(activo).not.toBe(presionado);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const sinAnimacion = await activo();
  await page.clock.fastForward(13000);
  expect(await activo()).toBe(sinAnimacion);
  await pista.press('Home');
  expect(await activo()).toBe(inicial);
});

test('Inicio móvil usa puntos compactos sin quitar la navegación táctil', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ir(page, 'dashboard?vista=resumen');
  const movil = page.locator('fin-inicio-movil');
  await expect(movil).toBeVisible();
  const controles = movil.locator('[data-slot=carrusel-controles]').first();
  await expect(controles).toBeVisible();
  const puntos = controles.locator('[data-slot=carrusel-punto]');
  expect(await puntos.count()).toBeGreaterThanOrEqual(2);
  expect(await puntos.count()).toBeLessThanOrEqual(3);
  await puntos.nth(1).click();
  await expect(puntos.nth(1)).toHaveAttribute('aria-current', 'true');
  await expect(movil.locator('[data-slot=carrusel-anterior], [data-slot=carrusel-siguiente]')).toHaveCount(0);
});
