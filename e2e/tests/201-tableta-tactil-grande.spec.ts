import { test, expect } from '../support/fixtures';

const RUTAS = [
  ['/dashboard', 'inicio'],
  ['/movements', 'movimientos'],
  ['/accounts', 'cuentas'],
  ['/people', 'personas'],
] as const;

for (const { nombre, hasTouch, dispositivo, otro } of [
  { nombre: 'tableta táctil de 11 pulgadas en horizontal', hasTouch: true, dispositivo: 'tableta', otro: 'escritorio' },
  { nombre: 'portátil sin pantalla táctil', hasTouch: false, dispositivo: 'escritorio', otro: 'tableta' },
]) {
  test.describe(nombre, () => {
    test.use({ viewport: { width: 1333, height: 800 }, isMobile: hasTouch, hasTouch });

    test(`recibe el diseño de ${dispositivo}`, async ({ page }) => {
      for (const [ruta, vista] of RUTAS) {
        await page.goto(ruta);
        await expect(page.locator(`[data-slot="${vista}-${dispositivo}"]`)).toBeVisible();
        await expect(page.locator(`[data-slot="${vista}-${otro}"]`)).toHaveCount(0);
      }
    });
  });
}
