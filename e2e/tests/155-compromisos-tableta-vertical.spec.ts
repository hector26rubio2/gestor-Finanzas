import { apiUrl } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { hoy } from '../support/tablero';
import { ir } from '../support/ui';

test('Próximos compromisos usa tres puntos en ambas orientaciones y mantiene sus acciones', async ({
  page,
  apiComo,
  semilla,
}) => {
  expect(process.env.E2E_DB_NAME).toMatch(/^finanzas_e2e_compromisos_tableta_\d+$/);
  expect(new URL(apiUrl).hostname).toBe('localhost');
  const api = await apiComo('superadmin');
  for (let i = 0; i < 6; i++) {
    await api.exigir('POST', '/api/v1/recurrences', {
      name: 'Compromiso ficticio Tableta ' + String(i + 1),
      movementTemplate: 2,
      amount: { amount: '20000', currency: 'COP' },
      target: { account: semilla.cuentas.ahorros },
      schedule: { frequency: 1, interval: 1, start: hoy(), end: null, dayOfMonth: null, dayOfWeek: null },
    });
  }
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 768, height: 1024 });
  await ir(page, 'movements');
  const pend = page.locator('[data-slot=movimientos-compromisos]');
  const carrusel = pend.locator('[data-slot=compromisos-carrusel]');
  const pista = carrusel.locator('[data-slot=carrusel-pista]');
  const puntos = carrusel.locator('[data-slot=carrusel-punto]');
  await expect(pend.getByRole('button', { name: /Compromiso ficticio Tableta 6/ }).first()).toBeAttached();
  {
    const alternar = pend.locator('[data-slot=compromisos-alternar]');
    await expect(alternar).toHaveAttribute('aria-expanded', 'true');
    const altura = (await alternar.boundingBox())!.height;
    expect(altura).toBeGreaterThanOrEqual(44);
    await alternar.click();
    await expect(alternar).toHaveAttribute('aria-expanded', 'false');
    await expect(carrusel).toHaveCount(0);
    await alternar.click();
    await expect(puntos).toHaveCount(3);
  }
  await expect(pend.locator('[data-slot=compromisos-fila]')).toHaveCount(0);
  expect(await pista.evaluate((el) => getComputedStyle(el).scrollbarWidth)).toBe('none');
  const titular = await pista.locator('[data-slot=compromiso]').first().innerText();
  await puntos.nth(1).click();
  await expect(puntos.nth(1)).toHaveAttribute('aria-current', 'true');
  await expect.poll(() => pista.evaluate((el) => el.scrollLeft)).toBeGreaterThan(10);
  const accion = pista.locator('[data-slot=compromiso]').nth(1);
  const compromiso = await accion.innerText();
  expect(compromiso).not.toBe(titular);
  const ruta = page.url();
  await accion.click();
  const recurrente = page
    .locator('[data-superficie=inspector]')
    .filter({ has: page.locator('[data-slot=pendiente-recurrente-detalle]') });
  await expect(recurrente).toBeVisible();
  await expect(recurrente.getByRole('heading', { name: /Compromiso ficticio Tableta/ })).toBeVisible();
  await expect(recurrente.locator('dd')).toHaveCount(3);
  await expect(page).toHaveURL(ruta);
  await recurrente.getByRole('button', { name: /Cerrar/ }).click();
  await expect(recurrente).toHaveCount(0);
  await expect(page).toHaveURL(ruta);

  await page.setViewportSize({ width: 1024, height: 768 });
  await ir(page, 'movements');
  await expect(pend.getByRole('button', { name: /Compromiso ficticio Tableta 6/ }).first()).toBeAttached();
  {
    const alternar = pend.locator('[data-slot=compromisos-alternar]');
    await expect(alternar).toHaveAttribute('aria-expanded', 'true');
    const altura = (await alternar.boundingBox())!.height;
    expect(altura).toBeGreaterThanOrEqual(44);
    await alternar.click();
    await expect(alternar).toHaveAttribute('aria-expanded', 'false');
    await expect(carrusel).toHaveCount(0);
    await alternar.click();
    await expect(puntos).toHaveCount(3);
  }
  await expect(pend.locator('[data-slot=compromisos-fila]')).toHaveCount(0);
  expect(await pista.evaluate((el) => getComputedStyle(el).scrollbarWidth)).toBe('none');
  await puntos.nth(1).click();
  await expect(puntos.nth(1)).toHaveAttribute('aria-current', 'true');
  await expect.poll(() => pista.evaluate((el) => el.scrollLeft)).toBeGreaterThan(10);
  const activo = carrusel.locator('[data-slot=carrusel-punto][aria-current=true]');
  const etiquetaAnterior = await activo.getAttribute('aria-label');
  await page.mouse.move(1, 1);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(carrusel).toBeInViewport();
  await page.clock.runFor(6100);
  await expect(activo).not.toHaveAttribute('aria-label', etiquetaAnterior!);
  const rutaHorizontal = page.url();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await pista.locator('[data-slot=compromiso]').filter({ hasText: 'Compromiso ficticio Tableta' }).first().click();
  await expect(recurrente).toBeVisible();
  await expect(page).toHaveURL(rutaHorizontal);
  await recurrente.getByRole('button', { name: /Cerrar/ }).click();
  await expect(recurrente).toHaveCount(0);
  await expect(page).toHaveURL(rutaHorizontal);
});
