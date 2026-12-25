import { credencialesCierre, credencialesPropietario } from '../support/entorno';
import { expect, test } from '../support/fixtures';

test.use({ storageState: { cookies: [], origins: [] } });

test.beforeEach(({ vigilancia }) => vigilancia.permitirSinSesion());

async function escribirCredenciales(page: import('@playwright/test').Page, usuario: string, clave: string) {
  await page.goto('/login');
  const campoUsuario = page.locator('input:not([type=password]):not([type=hidden])').first();
  await expect(campoUsuario).toBeVisible();
  await campoUsuario.fill(usuario);
  await page.locator('input[type=password]').fill(clave);
  await page.locator('button[type=submit]').click();
}

test.describe('Sesión', () => {
  test('SES-01 login con usuario y contraseña válidos lleva al tablero', async ({ page, vigilancia }) => {
    const { usuario, clave } = credencialesPropietario();
    await escribirCredenciales(page, usuario, clave);
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.locator('main')).toBeVisible();
  });

  test('SES-02 contraseña inválida muestra el error y no abre sesión', async ({ page, vigilancia }) => {
    const { usuario } = credencialesPropietario();
    await escribirCredenciales(page, usuario, 'clave-incorrecta-e2e');
    await expect(page.locator('[role=alert]').first()).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
    expect(vigilancia.escrituras.map((e) => e.estado)).toContain(401);
    vigilancia.aceptarErroresEsperados();
  });

  for (const recordar of [true, false])
    test(`SES-15 ${recordar ? 'recordar el dispositivo conserva' : 'sin recordar el dispositivo se pierde'} la sesión al cerrar el navegador`, async ({
      page,
      browser,
    }) => {
      const { usuario, clave } = credencialesPropietario();
      await page.goto('/login');
      if (recordar) await page.getByRole('checkbox', { name: 'Recordar este dispositivo' }).click();
      await page.locator('input:not([type=password]):not([type=hidden]):not([type=checkbox])').first().fill(usuario);
      await page.locator('input[type=password]').fill(clave);
      await page.locator('button[type=submit]').click();
      await expect(page).toHaveURL(/\/dashboard/);

      const { cookies, origins } = await page.context().storageState();
      const alReabrir = { cookies: cookies.filter(({ expires }) => expires > 0), origins };
      const reabierto = await browser.newContext({ storageState: alReabrir });
      try {
        const pagina = await reabierto.newPage();
        await pagina.goto(new URL('/movements', page.url()).href);
        await expect(pagina).toHaveURL(recordar ? /\/movements/ : /\/login/);
        if (recordar) await expect(pagina.locator('main')).toBeVisible();
      } finally {
        await reabierto.close();
      }
    });

  test('SES-08 sin sesión una ruta protegida redirige al login', async ({ page, vigilancia }) => {
    await page.goto('/movements');
    await expect(page).toHaveURL(/\/login/);
  });

  test('SES-14 cerrar sesión vuelve al login y exige autenticarse otra vez', async ({ page }) => {
    test.skip(
      !credencialesCierre(),
      'Requiere E2E_CIERRE_USER/E2E_CIERRE_PASSWORD: cuenta dedicada, porque el logout rota el sello de seguridad del usuario y mataría la sesión compartida de los demás tests.',
    );
    const { usuario, clave } = credencialesCierre()!;
    await escribirCredenciales(page, usuario, clave);
    await expect(page).toHaveURL(/\/dashboard/);
    await page.locator('[data-slot=profile-trigger]').click();
    await page.getByRole('menuitem', { name: /Cerrar sesión|Salir/i }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/movements');
    await expect(page).toHaveURL(/\/login/);
  });
});
