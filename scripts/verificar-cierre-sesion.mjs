import { readFileSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';
import { construirArranque, sesionConPermisos, simularApi, TODOS_LOS_PERMISOS } from './api-simulada.mjs';

// Ejecutar con el servidor web local de desarrollo ya disponible.
// node scripts/verificar-cierre-sesion.mjs
const web = new URL(process.env.FINANZAS_WEB_PRUEBA ?? 'http://localhost:4300');
if (!['localhost', '127.0.0.1', '[::1]'].includes(web.hostname)) throw new Error('La prueba solo admite web local.');

const banderas = JSON.parse(readFileSync(new URL('./fixtures/feature-flags.json', import.meta.url), 'utf8'));
const browser = await chromium.launch({ channel: 'chrome' });

try {
  for (const confirmado of [false, true]) {
    const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    await contexto.route('**/*', (route) => {
      const url = new URL(route.request().url());
      return url.origin === web.origin && !url.pathname.startsWith('/api/') ? route.continue() : route.abort();
    });
    await simularApi(contexto);
    await contexto.route('**/config.js', (route) =>
      route.fulfill({
        contentType: 'application/javascript',
        body: `window.__FINANZAS_CONFIG__={apiBaseUrl:${JSON.stringify(web.origin)}}`,
      }),
    );

    let arranques = 0;
    let cierres = 0;
    let intento = '';
    let coincidir = false;
    const sesion = sesionConPermisos(TODOS_LOS_PERMISOS);
    await contexto.route('**/api/v1/bootstrap*', (route) => {
      arranques++;
      return route.fulfill({
        json: construirArranque({ ...sesion, loginAttempt: coincidir ? intento : null }, banderas),
      });
    });
    await contexto.route('**/api/v1/auth/logout', (route) => {
      cierres++;
      return confirmado ? route.fulfill({ status: 204 }) : route.abort('failed');
    });
    await contexto.route('**/api/v1/auth/methods', (route) =>
      route.fulfill({ json: { password: true, google: false } }),
    );
    await contexto.route('**/api/v1/auth/csrf', (route) => route.fulfill({ json: { token: 'csrf-ficticio' } }));
    await contexto.route('**/api/v1/auth/login', (route) => {
      intento = route.request().postDataJSON().loginAttempt ?? '';
      return route.fulfill({ status: 204 });
    });

    const a = await contexto.newPage();
    const b = await contexto.newPage();
    const errores = [];
    for (const pestana of [a, b]) pestana.on('pageerror', (error) => errores.push(error.message));
    await Promise.all([a.goto(new URL('/dashboard', web).href), b.goto(new URL('/movements', web).href)]);
    const perfil = '[data-slot=profile-trigger]';
    for (const pestana of [a, b]) await expect(pestana.locator(perfil)).toBeVisible({ timeout: 30000 });
    await b.evaluate(() => {
      sessionStorage.setItem('finanzas.recibo.demo.destinos', 'comprobante-ficticio');
      sessionStorage.setItem('finanzas.borrador.demo', 'borrador-ficticio');
    });

    await a.bringToFront();
    await a.locator(perfil).click();
    const cerrar = a.getByRole('menuitem', { name: /Cerrar sesi.n|Salir/i });
    await expect(cerrar).toBeVisible();
    await cerrar.press('Enter');
    const aviso = (pestana) => pestana.locator('[data-slot=aviso-cierre-sesion]').filter({ visible: true });
    const texto = confirmado
      ? 'Sesión cerrada en el servidor.'
      : 'Sesión cerrada en este navegador. El servidor no confirmó el cierre.';
    for (const pestana of [a, b]) {
      await expect(pestana).toHaveURL(/\/login/);
      await expect(aviso(pestana)).toHaveText(texto);
      await expect(pestana.locator(perfil)).not.toBeVisible();
    }
    const arranquesAlCerrar = arranques;
    expect(cierres).toBe(1);

    await a.reload();
    await expect(aviso(a)).toHaveText(texto);
    await b.goto(new URL('/planning', web).href);
    await expect(b).toHaveURL(/\/login/);
    await expect(aviso(b)).toHaveText(texto);
    await b.goBack();
    await expect(b.locator(perfil)).not.toBeVisible();
    await b.goForward();
    await expect(aviso(b)).toHaveText(texto);
    await b.evaluate(() => {
      window.dispatchEvent(new Event('focus'));
      window.dispatchEvent(new Event('online'));
    });
    // Comprobar que los eventos asíncronos ni consultan bootstrap ni reenvían el cierre.
    const despues = await b.evaluate(
      () =>
        new Promise((resolve) => {
          window.setTimeout(
            () =>
              resolve([
                sessionStorage.getItem('finanzas.recibo.demo.destinos'),
                sessionStorage.getItem('finanzas.borrador.demo'),
              ]),
            250,
          );
        }),
    );
    expect(despues).toEqual(['comprobante-ficticio', 'borrador-ficticio']);
    expect(arranques).toBe(arranquesAlCerrar);
    expect(cierres).toBe(1);

    if (!confirmado) {
      const login = async () => {
        await a.locator('input[name=userName]').filter({ visible: true }).fill('usuario-ficticio');
        await a.locator('input[name=password]').filter({ visible: true }).fill('clave-ficticia');
        await a.getByRole('button', { name: 'Entrar', exact: true }).click();
      };
      await login();
      await expect.poll(() => intento).toMatch(/^[0-9a-f]{32}$/);
      await expect.poll(() => arranques).toBe(arranquesAlCerrar + 1);
      await expect(a.getByRole('alert')).toContainText('No se pudo confirmar el nuevo inicio de sesión');
      await expect(a).toHaveURL(/\/login/);
      coincidir = true;
      await login();
      await expect(a).toHaveURL(/\/dashboard/);
      await expect(aviso(b)).toHaveText(texto);
      await expect(b.locator(perfil)).not.toBeVisible();
      expect(cierres).toBe(1);
    }
    expect(errores).toEqual([]);
    console.log(`✓ Bloqueo en dos pestañas con cierre ${confirmado ? 'confirmado' : 'sin red'}`);
    await contexto.close();
  }
} finally {
  await browser.close();
}
