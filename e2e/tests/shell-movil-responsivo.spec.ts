import { expect, test } from '../support/fixtures';
import { credencialesPropietario, identificadorDeCorrida } from '../support/entorno';
import { dialogo, esperarMovimiento, guardarMovimientoCompacto, ir } from '../support/ui';

for (const [width, height] of [
  [320, 640],
  [390, 844],
  [430, 932],
] as const) {
  test.describe(`Armazón móvil ${width}px`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test('mantiene acciones táctiles en cabecera, navega con Más y devuelve el foco', async ({ page }) => {
      await ir(page, 'accounts');
      const cabecera = page.locator('[data-slot=topbar]');
      await expect(cabecera).toBeVisible();
      await expect
        .poll(() =>
          cabecera.evaluate((elemento) => {
            const cajas = [...elemento.querySelectorAll('button,a')]
              .filter((el) => el.getClientRects().length)
              .map((el) => el.getBoundingClientRect());
            return {
              altura: elemento.getBoundingClientRect().height,
              minimo: Math.min(...cajas.map((b) => Math.min(b.width, b.height))),
              fuera: cajas.some((b) => b.left < 0 || b.right > innerWidth + 1),
              overflow: document.documentElement.scrollWidth - innerWidth,
            };
          }),
        )
        .toMatchObject({ altura: expect.any(Number), minimo: 44, fuera: false, overflow: 0 });
      expect((await cabecera.boundingBox())!.height).toBeLessThan(100);
      const mas = page.locator('[data-slot=barra-inferior]').getByRole('button', { name: 'Más', exact: true });
      await mas.tap();
      const hoja = page.locator('[data-slot=hoja-mas]');
      await expect(hoja).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(hoja).toBeHidden();
      await expect(mas).toBeFocused();
      await mas.tap();
      await hoja.getByRole('link', { name: 'Calendario' }).tap();
      await expect(page).toHaveURL(/\/calendar/);
      await expect(mas).toHaveAttribute('aria-current', 'page');
      await page.locator('[data-slot=barra-inferior]').getByRole('link', { name: 'Inicio', exact: true }).tap();
      await expect(page).toHaveURL(/\/dashboard/);
      await expect(mas).not.toHaveAttribute('aria-current', 'page');
      const buscar = page.locator('[data-slot=topbar] [data-tour=buscar]');
      await buscar.tap();
      const paleta = page.locator('[data-slot=paleta-hoja]');
      await expect(paleta.getByRole('combobox')).toBeFocused();
      await paleta.getByRole('combobox').fill('reportes');
      await page.keyboard.press('Escape');
      await expect(paleta).toBeHidden();
      await expect(buscar).toBeFocused();
      await page.keyboard.press('Control+k');
      await expect(paleta.getByRole('combobox')).toBeFocused();
      await paleta.getByRole('combobox').fill('reportes');
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/reports/);
      await expect(page.locator('[data-tour=reportar]:visible')).toHaveCount(0);
    });
  });
}

test('reporte de problema se abre desde Más sin un flotante sobre el contenido', async ({ page, vigilancia }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ir(page, 'accounts');
  const marca = vigilancia.marca();
  await page.locator('[data-slot=barra-inferior]').getByRole('button', { name: 'Más', exact: true }).click();
  await page.locator('[data-slot=hoja-mas]').getByRole('button', { name: 'Reportar un problema' }).click();
  await expect(dialogo(page)).toBeVisible({ timeout: 20_000 });
  await expect(dialogo(page).getByRole('textbox')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialogo(page)).toBeHidden();
  expect(vigilancia.escriturasDesde(marca).filter((e) => e.ruta.includes('/bug-reports'))).toHaveLength(0);
  await expect(page.locator('[data-tour=reportar]:visible')).toHaveCount(0);
});

test('sidebar de Tableta horizontal conserva desplazamiento sin mostrar scrollbar', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await ir(page, 'accounts');
  const nav = page.locator('.nav-scroll');
  const estilos = () =>
    nav.evaluate((el) => ({
      scrollbar: getComputedStyle(el).scrollbarWidth,
      overflow: getComputedStyle(el).overflowY,
    }));
  await expect.poll(estilos).toEqual({ scrollbar: 'none', overflow: 'auto' });
  await page.setViewportSize({ width: 1024, height: 540 });
  await page.locator('[data-tour=menu-colapsar]:visible').click();
  await expect.poll(() => nav.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
  await nav.hover();
  await page.mouse.wheel(0, 800);
  await expect.poll(() => nav.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await nav.locator('a:visible').first().focus();
  await expect.poll(() => nav.evaluate((el) => el.scrollTop)).toBe(0);
});

test.describe('Acceso en móvil corto', () => {
  test.use({
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    isMobile: true,
    storageState: { cookies: [], origins: [] },
  });
  test('login real permite introducir contraseña, verla y acceder sin recortes', async ({ page, vigilancia }) => {
    vigilancia.permitirSinSesion();
    const { usuario, clave } = credencialesPropietario();
    await page.goto('/login');
    const user = page.locator('input[name=userName]');
    const pass = page.locator('input[name=password]');
    await user.fill(usuario);
    await pass.fill(clave);
    await page.getByRole('button', { name: 'Mostrar contraseña' }).tap();
    await expect(pass).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Mostrar contraseña' }).tap();
    await expect(pass).toHaveAttribute('type', 'password');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    const botones = page.locator('[data-slot=login-movil] footer button');
    const [idioma, tema] = await Promise.all([botones.nth(0).boundingBox(), botones.nth(1).boundingBox()]);
    expect(idioma!.y).toBeCloseTo(tema!.y, 0);
    expect(idioma!.height).toBeGreaterThanOrEqual(44);
    expect(tema!.height).toBeGreaterThanOrEqual(44);
    await page.locator('button[type=submit]').tap();
    await expect(page).toHaveURL(/\/dashboard/);
  });
});

test('guardar un gasto muestra aviso inferior que no tapa la barra ni Nuevo movimiento', async ({
  page,
  vigilancia,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ir(page, 'movements');
  const nuevo = page.getByRole('button', { name: 'Nuevo movimiento', exact: true }).filter({ visible: true });
  await nuevo.click();
  const descripcion = `E2E aviso inferior ${identificadorDeCorrida}`;
  await guardarMovimientoCompacto(page, vigilancia, { monto: 1000, descripcion, categoria: 'Mercado' });
  const aviso = page.locator('[data-sonner-toast]:visible').first();
  await expect(aviso).toBeVisible();
  const nav = page.locator('[data-slot=barra-inferior]');
  await expect
    .poll(async () => {
      const [a, n, b] = await Promise.all([aviso.boundingBox(), nav.boundingBox(), nuevo.boundingBox()]);
      return {
        visible: a!.y > 0,
        barraLibre: a!.y + a!.height <= n!.y,
        botonLibre:
          a!.x + a!.width <= b!.x || a!.x >= b!.x + b!.width || a!.y + a!.height <= b!.y || a!.y >= b!.y + b!.height,
      };
    })
    .toEqual({ visible: true, barraLibre: true, botonLibre: true });
  console.log(
    'Geometria aviso',
    await aviso.boundingBox(),
    'FAB',
    await nuevo.boundingBox(),
    'nav',
    await nav.boundingBox(),
  );
  const cerrar = aviso.locator('[data-close-button]');
  await expect(cerrar).toBeVisible();
  const caja = await cerrar.boundingBox();
  expect(caja!.width).toBeGreaterThanOrEqual(44);
  expect(caja!.height).toBeGreaterThanOrEqual(44);
  await cerrar.click();
  await expect(aviso).toBeHidden();
  await esperarMovimiento(page, descripcion, 1000);
});
