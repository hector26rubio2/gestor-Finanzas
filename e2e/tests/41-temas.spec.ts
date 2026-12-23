import { expect, test, type Page } from '@playwright/test';
import { prepararContexto } from '../support/contexto';
import { apiUrl, credencialesCierre, credencialesDeRol, type Credenciales } from '../support/entorno';

// El contexto bloquea SW únicamente para que el 500 sintético llegue al cliente.
// La consulta offline sigue ejercitada y las pruebas PWA usan el SW real.
test.use({
  storageState: { cookies: [], origins: [] },
  viewport: { width: 1440, height: 900 },
  serviceWorkers: 'block',
});

async function entrar(page: Page, cuenta: Credenciales) {
  await page.goto('/login');
  await page.locator('input:not([type=password]):not([type=hidden])').first().fill(cuenta.usuario);
  await page.locator('input[type=password]').fill(cuenta.clave);
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto('/settings?section=studio');
  await expect(page.locator('fin-theme-studio')).toBeVisible();
}

async function salir(page: Page) {
  await page.locator('[data-slot=profile-trigger]').click();
  await page.getByRole('menuitem', { name: /Cerrar sesión|Salir/i }).click();
  await expect(page).toHaveURL(/\/login/);
}

test('tema propio: persistencia, fallo de red y aislamiento entre cuentas', async ({ page, context }) => {
  page.setDefaultTimeout(10000);
  const segunda = credencialesCierre();
  test.skip(
    !segunda || !process.env.E2E_DUENO_USER || !process.env.E2E_DB_NAME?.startsWith('finanzas_e2e_temas_'),
    'Requiere una base exclusiva de temas en e2e:local',
  );
  const cuenta = credencialesDeRol('propietario');
  await prepararContexto(context);
  await entrar(page, cuenta);
  const nombre = page.locator('input[name=themeName]');
  const color = page.locator('fin-theme-studio').getByLabel(/Principal/);
  const guardar = page.getByRole('button', { name: 'Guardar y aplicar' });
  const raiz = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--accent'));
  const tema = 'Bosque E2E';
  const verde = '#136b47';
  async function comprobar() {
    await expect(nombre).toHaveValue(tema);
    await expect(color).toHaveValue(verde);
    await expect.poll(raiz).toBe(verde);
  }
  await expect(nombre).toBeVisible();
  await nombre.fill(tema);
  await color.fill(verde);
  const url = apiUrl + '/api/v1/preferences';
  const respuesta = page.waitForResponse((r) => r.url() === url && r.request().method() === 'PUT');
  await guardar.click();
  const guardado = await respuesta;
  expect(guardado.ok()).toBeTruthy();
  await expect(page.getByText('Tema “Bosque E2E” guardado').first()).toBeVisible();
  await comprobar();
  await page.locator('a[href="/people"]:visible').first().click();
  await expect(page.locator('app-people-tab')).toBeVisible();
  await expect.poll(raiz).toBe(verde);
  await page.goBack();
  await comprobar();
  await page.reload();
  await comprobar();
  await salir(page);
  await entrar(page, cuenta);
  await comprobar();

  await nombre.fill('Solo borrador');
  await color.fill('#8448ac');
  await expect(page.locator('fin-theme-studio fin-theme-preview')).toContainText('Solo borrador');
  await expect.poll(raiz).toBe(verde);
  await page.evaluate(() => {
    const registro = document.createElement('meta');
    registro.id = 'confirmacion-indebida';
    document.head.append(registro);
    new MutationObserver(() => {
      if (document.body.innerText.includes('Tema “Solo borrador” guardado')) registro.content = 'sí';
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  // Offline es consulta sin sesión: el editor no existe y no inicia escrituras.
  // No se promete sincronizar ni conservar el borrador de tema desconectado.
  let intentos = 0;
  const contar = (r: import('@playwright/test').Request) => {
    if (r.url() === url && r.method() === 'PUT') intentos++;
  };
  page.on('request', contar);
  await context.setOffline(true);
  try {
    await expect(page.getByTestId('aviso-sin-conexion')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Consulta sin conexión' })).toBeVisible();
    await expect(page.locator('fin-theme-studio')).toHaveCount(0);
    await expect(guardar).toHaveCount(0);
    expect(intentos).toBe(0);
    expect(await page.locator('#confirmacion-indebida').getAttribute('content')).toBeNull();
  } finally {
    await context.setOffline(false);
    page.off('request', contar);
  }
  await expect(page.getByTestId('aviso-sin-conexion')).toHaveCount(0);
  if (new URL(page.url()).pathname === '/login') await entrar(page, cuenta);
  else await page.goto('/settings?section=studio');
  await comprobar();
  const confirmadoReconectar = await context.request.get(url);
  expect(confirmadoReconectar.ok()).toBeTruthy();
  expect(JSON.parse((await confirmadoReconectar.json()).customThemeJson)).toMatchObject({ name: tema, primary: verde });
  await nombre.fill('Solo borrador');
  await color.fill('#8448ac');
  await expect(guardar).toBeEnabled();
  await page.evaluate(() => {
    if (document.querySelector('#confirmacion-indebida')) return;
    const registro = document.createElement('meta');
    registro.id = 'confirmacion-indebida';
    document.head.append(registro);
    new MutationObserver(() => {
      if (document.body.innerText.includes('Tema "Solo borrador" guardado')) registro.content = 'sí';
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  const apiError = async (route: import('@playwright/test').Route) => {
    if (route.request().method() !== 'PUT') return route.continue();
    await route.fulfill({
      status: 500,
      contentType: 'application/problem+json',
      headers: {
        'access-control-allow-origin': new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
      },
      json: { title: 'Error de prueba', status: 500 },
    });
  };
  await page.route(url, apiError);
  try {
    const respuesta500 = page.waitForResponse((r) => r.url() === url && r.status() === 500);
    await guardar.click();
    await respuesta500;
    await expect(page.getByText('No fue posible guardar las preferencias.').first()).toBeVisible();
    expect(await page.locator('#confirmacion-indebida').getAttribute('content')).toBeNull();
    await expect.poll(raiz).toBe(verde);
    await expect(nombre).toHaveValue('Solo borrador');
  } finally {
    await page.unroute(url, apiError);
  }

  await page.reload();
  await comprobar();
  const persistido = await context.request.get(url);
  expect(persistido.ok()).toBeTruthy();
  const { userId: titular, customThemeJson } = await persistido.json();
  expect(titular).toBeTruthy();
  expect(JSON.parse(customThemeJson)).toMatchObject({ name: tema, primary: verde });
  await salir(page);
  await entrar(page, segunda!);
  const preferencias = await context.request.get(url);
  expect(preferencias.ok()).toBeTruthy();
  const otraCuenta = await preferencias.json();
  expect(otraCuenta.userId).toBeTruthy();
  expect(otraCuenta.userId).not.toBe(titular);
  expect(otraCuenta.customThemeJson ?? '').not.toContain(tema);
  await expect.poll(raiz).not.toBe(verde);
});
