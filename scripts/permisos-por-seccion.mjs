import matriz from './fixtures/secciones.json' with { type: 'json' };
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { construirArranque } from './api-simulada.mjs';

const baseUrl = process.env.UI_TEST_URL ?? 'http://127.0.0.1:4300';
const apiBaseUrl = 'http://api.invalido.local';

const secciones = Object.entries(matriz);

const banderas = secciones
  .filter(([ruta]) => ruta !== 'admin')
  .map(([ruta]) => ({ key: ruta, isEnabled: true, userId: null, updatedAt: '2026-01-01T00:00:00Z' }));

const vacios = {
  'movement-kinds': '[]',
  accounts: '[]',
  cards: '[]',
  categories: '[]',
  people: '[]',
  debts: '[]',
  investments: '[]',
  notifications: '[]',
  preferences: 'null',
  'movements/search': '{"items":[],"page":1,"size":25,"total":0,"totalPages":0,"hasNext":false}',
};

const sesion = (permisos) => ({
  user: {
    id: '20000000-0000-0000-0000-000000000001',
    displayName: 'Prueba',
    email: 'prueba@example.test',
    isActive: true,
  },
  organization: {
    id: '10000000-0000-0000-0000-000000000001',
    name: 'Espacio de prueba',
    slug: 'prueba',
    baseCurrency: 'COP',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
  },
  capabilities: [],
  organizations: [],
  expiresAt: new Date(Date.now() + 3600000).toISOString(),
  permissions: ['sesion.ver', ...permisos],
});

let server;

async function isReady() {
  try {
    return (await fetch(`${baseUrl}/login`)).ok;
  } catch {
    return false;
  }
}

async function ensureServer() {
  if (await isReady()) return console.log(`Reusing server at ${baseUrl}`);
  console.log(`Starting Angular server at ${baseUrl}`);
  server = spawn(
    process.execPath,
    ['node_modules/@angular/cli/bin/ng.js', 'serve', '--port', new URL(baseUrl).port || '4300'],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      detached: process.platform !== 'win32',
    },
  );
  let salida = '';
  server.stdout.on('data', (chunk) => (salida += chunk));
  server.stderr.on('data', (chunk) => (salida += chunk));
  const limite = Date.now() + 90_000;
  while (Date.now() < limite) {
    if (server.exitCode !== null) throw new Error(`El servidor murio al arrancar.\n${salida}`);
    if (await isReady()) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`El servidor no estuvo listo en 90 segundos.\n${salida}`);
}

function stopServer() {
  if (!server?.pid) return;
  if (process.platform === 'win32') server.kill('SIGTERM');
  else
    try {
      process.kill(-server.pid, 'SIGTERM');
    } catch {
      server.kill('SIGTERM');
    }
}

function browserExecutable() {
  const candidatos = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
  ].filter(Boolean);
  return candidatos.find(existsSync);
}

async function revisar(browser, ruta, permiso, caso = 'permitido', extras = []) {
  const denegado = caso === 'sin permiso' || caso === 'bandera apagada';
  const alternativa = ruta === 'dashboard' ? 'movements' : 'dashboard';
  const destinoEsperado = denegado ? alternativa : ruta;
  const permisos = [
    ...(caso === 'sin permiso' ? [] : [permiso]),
    ...(denegado ? [matriz[alternativa]] : []),
    ...extras,
  ];
  const efectivas = banderas.map((b) => ({ ...b, isEnabled: caso !== 'bandera apagada' || b.key !== ruta }));
  const detalle = ruta + ' · ' + caso;
  const context = await browser.newContext({ locale: 'es-CO', viewport: { width: 1280, height: 900 } });
  try {
    await context.route('https://fonts.googleapis.com/**', (route) =>
      route.fulfill({ contentType: 'text/css', body: '' }),
    );
    await context.route('**/api/v1/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
    );
    let consultas = 0;
    await context.route('**/api/v1/superadmin/users*', (route) => {
      consultas++;
      return route.fulfill({ json: { items: [], page: 1, size: 25, total: 0, totalPages: 0, hasNext: false } });
    });
    await context.route('**/config.js', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: `window.__FINANZAS_CONFIG__ = { apiBaseUrl: '${apiBaseUrl}' };`,
      }),
    );
    await context.route('**/api/v1/bootstrap*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(construirArranque(sesion(permisos), efectivas)),
      }),
    );
    await context.route('**/api/v1/feature-flags*', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(efectivas) }),
    );
    for (const [nombre, cuerpo] of Object.entries(vacios))
      await context.route(`**/api/v1/${nombre}*`, (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: cuerpo }),
      );
    await context.route('**/api/v1/events*', (route) =>
      route.fulfill({ status: 200, contentType: 'text/event-stream', body: ': conectado\n\n' }),
    );

    let esquemas = 0;
    await context.route('**/api/v1/me/import/schema*', (route) => {
      esquemas++;
      return route.fulfill({ json: { properties: { people: { items: { properties: { ref: {}, name: {} } } } } } });
    });
    await context.addInitScript(() => localStorage.setItem('finanzas.tutorial.al-entrar', 'false'));
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errores = [];
    page.on('pageerror', (error) => errores.push(error.message));
    page.on('console', (mensaje) => {
      if (mensaje.type() === 'error') errores.push(mensaje.text());
    });

    page.on('requestfailed', (r) => {
      if (r.failure()?.errorText !== 'net::ERR_ABORTED') errores.push(r.url() + ' ' + r.failure()?.errorText);
    });
    await page.goto(`${baseUrl}/${ruta}`, { waitUntil: 'domcontentloaded' });
    const enlace = page.locator('nav a[href="/' + destinoEsperado + '"]:visible');
    await enlace.first().waitFor({ timeout: 10000 });
    await page.waitForURL((url) => url.pathname === '/' + destinoEsperado, {
      waitUntil: 'domcontentloaded',
      timeout: 5000,
    });
    await page.waitForFunction(
      () => (document.querySelector('main#contenido-principal')?.innerText ?? '').trim().length > 40,
      null,
      { timeout: 10000 },
    );
    assert.equal(await enlace.count(), 1, detalle + ' · entrada visible duplicada');
    assert.equal(
      await page
        .locator('nav a')
        .evaluateAll(
          (links, permitidos) => links.filter((link) => !permitidos.includes(link.getAttribute('href'))).length,
          caso === 'actualizar usuarios'
            ? ['/admin', '/admin?tab=summary', '/admin?tab=users']
            : ['/' + destinoEsperado],
        ),
      0,
      detalle + ' · enlace ajeno',
    );
    if (caso === 'actualizar usuarios') {
      const boton = page.getByRole('button', { name: 'Actualizar', exact: true });
      await page.waitForFunction(() => document.querySelector('button[aria-label="Actualizar"]:enabled'));
      assert.equal(consultas, 1);
      await Promise.all([page.waitForResponse((r) => r.url().includes('/superadmin/users')), boton.click()]);
      assert.equal(consultas, 2);
      for (const width of [1440, 1024, 768, 390]) {
        await page.setViewportSize({ width, height: 900 });
        const dispositivo = width >= 1280 ? 'escritorio' : width >= 600 ? 'tableta' : 'movil';
        await page.locator('app-admin-' + dispositivo).waitFor();
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          true,
          'desbordamiento ' + width,
        );
      }
    }
    if (denegado) {
      assert.equal(await page.locator('nav a[href="/' + ruta + '"]').count(), 0, detalle);
      assert.equal(esquemas, 0, detalle + ' · se solicitó el esquema sin acceso');
    } else if (ruta === 'import') {
      await page.locator('fin-carga [data-tour="carga-modo"]').waitFor();
      const botones = page.locator('fin-carga [data-tour="carga-modo"] button');
      const modos = [
        ['importacion.archivos.crear', 'Subir archivo'],
        ['importacion.manual.crear', 'Crear manualmente'],
        ['importacion.pegar.crear', 'Pegar datos'],
      ];
      assert.deepEqual(
        (await botones.allTextContents()).map((t) => t.trim()),
        modos.filter(([p]) => permisos.includes(p)).map(([, t]) => t),
        detalle,
      );
      if (permisos.includes('importacion.pegar.crear')) {
        await page.getByLabel('Datos para pegar').fill('ref;name\na;Ana');
        await page.locator('fin-carga button.primary').filter({ hasText: 'Agregar datos' }).click();
        const puedeVer = permisos.includes('importacion.previsualizacion.ver');
        const confirmar = page.getByRole('button', { name: 'Confirmar importación' });
        await confirmar.waitFor();
        assert.equal(await confirmar.isEnabled(), !puedeVer, detalle);
        assert.equal(await page.getByRole('button', { name: 'Previsualizar' }).count(), Number(puedeVer), detalle);
      }
    }
    assert.deepEqual(errores, [], detalle + ' · consola');
    console.log('PASS', detalle, permisos.join(', '));
  } finally {
    await context.close();
  }
}

async function main() {
  await ensureServer();
  const executablePath = browserExecutable();
  assert.ok(executablePath, 'No se encontro Chrome ni Edge. Apunte PLAYWRIGHT_CHROMIUM_EXECUTABLE al ejecutable.');
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const fallos = [];
  try {
    for (const [ruta, permiso] of secciones) {
      const casos = [
        ['permitido', []],
        ['sin permiso', ruta === 'import' ? ['importacion.manual.crear', 'importacion.previsualizacion.ver'] : []],
      ];
      if (ruta !== 'admin') casos.push(['bandera apagada', []]);
      if (ruta === 'admin') casos.push(['actualizar usuarios', ['administracion.usuarios.listar']]);
      if (ruta === 'import')
        casos.push(
          ['archivo', ['importacion.archivos.crear']],
          ['manual', ['importacion.manual.crear']],
          ['pegar sin vista previa', ['importacion.pegar.crear']],
          ['pegar con vista previa', ['importacion.pegar.crear', 'importacion.previsualizacion.ver']],
        );
      for (const [caso, extras] of casos) {
        try {
          await revisar(browser, ruta, permiso, caso, extras);
        } catch (error) {
          fallos.push(ruta + ' · ' + caso + ': ' + (error instanceof Error ? error.message : String(error)));
        }
      }
    }
  } finally {
    await browser.close();
  }
  assert.equal(fallos.length, 0, `\n${fallos.join('\n\n')}`);
  console.log(
    `Permisos por seccion: ${secciones.length} secciones, acceso permitido y denegado, banderas y modalidades de carga`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(stopServer);
