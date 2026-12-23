import matriz from './fixtures/secciones.json' with { type: 'json' };
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { construirArranque, sesionConPermisos } from './api-simulada.mjs';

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

const permisoOrg = 'administracion.organizacion.gestionar';
const pestanasOrg = ['summary', 'users', 'invitations', 'roles', 'flags', 'audit', 'errors'];
const delegacionesOrg = {
  'solo invitaciones': {
    permiso: 'administracion.roles.delegar.invitaciones',
    tab: 'invitations',
    consulta: 'invitations/roles',
  },
  'solo banderas': { permiso: 'administracion.roles.delegar.banderas', tab: 'flags', consulta: 'feature-flags' },
  'solo auditoría': { permiso: 'administracion.roles.delegar.auditoria', tab: 'audit', consulta: 'audit' },
};
const paginaAdminVacia = { items: [], page: 1, size: 25, total: 0, totalPages: 0, hasNext: false };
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
  const denegado = ['sin permiso', 'bandera apagada', 'permisos heredados'].includes(caso);
  const delegacion = ruta === 'admin' ? delegacionesOrg[caso] : undefined;
  const alcanceLocal = ruta === 'admin' && (caso === 'permitido' || !!delegacion);
  const superadmin = ruta === 'admin' && caso === 'actualizar usuarios';
  const alternativa = ruta === 'dashboard' ? 'movements' : 'dashboard';
  const destinoEsperado = denegado ? alternativa : ruta;
  const permisos = [
    ...(caso === 'sin permiso' ? [] : [alcanceLocal ? (delegacion?.permiso ?? permisoOrg) : permiso]),
    ...(denegado ? [matriz[alternativa]] : []),
    ...extras,
  ];
  const efectivas = banderas.map((b) => ({ ...b, isEnabled: caso !== 'bandera apagada' || b.key !== ruta }));
  const detalle = ruta + ' · ' + caso;
  const sesion = sesionConPermisos(['sesion.ver', ...permisos], [], { superadmin });
  const context = await browser.newContext({
    locale: 'es-CO',
    viewport: { width: 1280, height: 900 },
    serviceWorkers: 'block',
  });
  try {
    await context.route('https://fonts.googleapis.com/**', (route) =>
      route.fulfill({ contentType: 'text/css', body: '' }),
    );
    await context.route('**/api/v1/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
    );
    let consultasUsuarios = 0;
    const consultasAdmin = { plataforma: [], organizacion: [] };
    await context.route(/\/api\/v1\/(superadmin|organization\/administration)\//, (route) => {
      const path = new URL(route.request().url()).pathname;
      const plataforma = path.startsWith('/api/v1/superadmin/');
      const recurso = path.split('/').at(-1);
      const prefijo = plataforma ? '/api/v1/superadmin/' : '/api/v1/organization/administration/';
      const relativa = path.slice(prefijo.length);
      consultasAdmin[plataforma ? 'plataforma' : 'organizacion'].push(relativa);
      if (plataforma && recurso === 'users') consultasUsuarios++;
      if (!plataforma && relativa === 'invitations/roles') return route.fulfill({ json: [] });
      if (delegacion && relativa === 'organizations')
        return route.fulfill({
          json: {
            ...paginaAdminVacia,
            items: [{ ...sesion.organization, memberCount: 1, isDefault: true }],
            total: 1,
            totalPages: 1,
          },
        });
      const paginado = ['users', 'organizations', 'roles', 'audit', 'errors', 'members'].includes(recurso);
      return route.fulfill({ json: paginado ? paginaAdminVacia : [] });
    });
    await context.route('**/api/v1/session', (route) => route.fulfill({ json: sesion }));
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
        body: JSON.stringify(construirArranque(sesion, efectivas)),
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
    let vistasPrevias = 0;
    let importaciones = 0;
    await context.route('**/api/v1/me/import/schema*', (route) => {
      esquemas++;
      return route.fulfill({ json: { properties: { people: { items: { properties: { ref: {}, name: {} } } } } } });
    });
    await context.route('**/api/v1/me/import/preview*', (route) => {
      vistasPrevias++;
      return route.fulfill({
        json: {
          puedeConfirmar: true,
          aplicadoAntes: null,
          truncado: false,
          totales: { nuevos: 1, errores: 0, sinPermiso: 0 },
          registros: [{ ref: 'a', etiqueta: 'Ana', estado: 'nuevo', coleccion: 'people' }],
          errores: [],
          grafo: { nodos: [], enlaces: [] },
          detalles: [],
        },
      });
    });
    await context.route(/\/api\/v1\/me\/import(?:\?|$)/, (route) => {
      importaciones++;
      return route.fulfill({ json: { creados: 1, enlazados: 0, omitidos: 0 } });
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
    const respuestaDelegada = delegacion
      ? page.waitForResponse(
          (r) => new URL(r.url()).pathname === '/api/v1/organization/administration/' + delegacion.consulta,
        )
      : null;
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
    const pestanasPermitidas = delegacion ? [delegacion.tab] : pestanasOrg;
    const enlacesPermitidos = alcanceLocal
      ? ['/admin', ...(pestanasPermitidas.length > 1 ? pestanasPermitidas.map((tab) => '/admin?tab=' + tab) : [])]
      : superadmin
        ? ['/admin', '/admin?tab=summary', '/admin?tab=users']
        : ['/' + destinoEsperado];
    const enlaces = await page.locator('nav a').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    assert.deepEqual(
      enlaces.filter((href) => !enlacesPermitidos.includes(href)),
      [],
      detalle + ' · enlace ajeno',
    );
    if (alcanceLocal) {
      await page.locator('[data-page=admin]').waitFor({ state: 'visible' });
      assert.deepEqual([...enlaces].sort(), [...enlacesPermitidos].sort(), detalle + ' · enlaces del alcance exacto');
      const pestanas = await page
        .locator('[data-slot=riel-de-admin] [data-seccion]')
        .evaluateAll((botones) => botones.map((b) => b.getAttribute('data-seccion')));
      assert.deepEqual(pestanas, pestanasPermitidas, detalle + ' · pestañas del alcance exacto');
      assert.equal(await page.locator('nav a[href="/admin?tab=organizations"]').count(), 0, detalle);
      assert.deepEqual(consultasAdmin.plataforma, [], detalle + ' · consultó administración de plataforma');
      if (delegacion) {
        assert.equal((await respuestaDelegada).ok(), true, detalle + ' · consulta autorizada');
        const permitidas = ['organizations', delegacion.consulta];
        if (delegacion.tab === 'flags') permitidas.push(`organizations/${sesion.organization.id}/feature-flags`);
        assert.deepEqual(
          consultasAdmin.organizacion.filter((consulta) => !permitidas.includes(consulta)),
          [],
          detalle + ' · consultó otra acción de organización',
        );
      }
    }
    if (superadmin) {
      const boton = page.getByRole('button', { name: 'Actualizar', exact: true });
      await page.waitForFunction(() => document.querySelector('button[aria-label="Actualizar"]:enabled'));
      assert.equal(consultasUsuarios, 1);
      await Promise.all([page.waitForResponse((r) => r.url().includes('/superadmin/users')), boton.click()]);
      assert.equal(consultasUsuarios, 2);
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
      assert.deepEqual(
        consultasAdmin,
        { plataforma: [], organizacion: [] },
        detalle + ' · consultó administración sin acceso',
      );
    } else if (ruta === 'import') {
      await page.locator('fin-carga [data-tour="carga-modo"]').waitFor();
      const botones = page.locator('fin-carga [data-tour="carga-modo"] button');
      const modos = [
        ['importacion.archivos.crear', 'Subir archivo'],
        ['importacion.manual.crear', 'Crear manualmente'],
        ['importacion.pegar.crear', 'Pegar datos'],
      ];
      assert.deepEqual(
        await botones.evaluateAll((nodos) =>
          nodos.map((nodo) => nodo.getAttribute('aria-label') || nodo.textContent.trim()),
        ),
        modos.filter(([p]) => permisos.includes(p)).map(([, t]) => t),
        detalle,
      );
      if (permisos.includes('importacion.pegar.crear')) {
        await page.getByRole('button', { name: 'Pegar datos', exact: true }).click();
        await page
          .getByLabel('Datos para pegar')
          .fill(JSON.stringify({ schemaVersion: 1, baseCurrency: 'COP', people: [{ ref: 'a', name: 'Ana' }] }));
        const puedeVer = permisos.includes('importacion.previsualizacion.ver');
        const alPrevisualizar = puedeVer
          ? page.waitForResponse(
              (r) => new URL(r.url()).pathname === '/api/v1/me/import/preview' && r.request().method() === 'POST',
            )
          : null;
        await page.getByRole('button', { name: 'Agregar datos', exact: true }).click();
        const confirmar = page.getByRole('button', { name: 'Confirmar importación', exact: true });
        await confirmar.waitFor();
        if (alPrevisualizar) {
          assert.equal((await alPrevisualizar).ok(), true, detalle);
          assert.equal(vistasPrevias, 1, detalle);
        } else {
          await page.getByText('Tu perfil no permite previsualizar la carga.', { exact: false }).first().waitFor();
          assert.equal(vistasPrevias, 0, detalle + ' · se solicitó vista previa sin permiso');
        }
        await confirmar.and(page.locator('button:enabled')).waitFor();
        assert.equal(importaciones, 0, detalle + ' · preparar un lote no debe importarlo');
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
      if (ruta === 'admin')
        casos.push(
          ['permisos heredados', ['administracion.usuarios.listar']],
          ['actualizar usuarios', ['administracion.usuarios.listar']],
          ...Object.keys(delegacionesOrg).map((caso) => [caso, []]),
        );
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
