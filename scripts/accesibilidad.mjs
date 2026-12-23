import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { CON_IMPORTACION, PERMISOS_VISUALES_ADMIN, simularApi } from './api-simulada.mjs';

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const baseUrl = process.env.UI_TEST_URL ?? 'http://127.0.0.1:4300';

const rutas = [
  'dashboard',
  'dashboard?vista=tablero',
  'movements',
  'calendar',
  'accounts',
  'people',
  'portfolio',
  'planning',
  'reports',
  'notifications',
  'settings',
  'settings?section=categories',
  'import',
  'admin',
];

const escenarios = [
  { nombre: 'escritorio claro', viewport: { width: 1440, height: 900 }, colorScheme: 'light' },
  { nombre: 'escritorio oscuro', viewport: { width: 1440, height: 900 }, colorScheme: 'dark' },
  { nombre: 'movil claro', viewport: { width: 390, height: 844 }, colorScheme: 'light' },
  { nombre: 'tableta claro', viewport: { width: 768, height: 1024 }, colorScheme: 'light' },
];

const impactosQueFallan = new Set(['serious', 'critical']);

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
  for (const candidato of candidatos) {
    const resultado = spawnSync(candidato, ['--version'], { windowsHide: true, encoding: 'utf8' });
    if (!resultado.error && resultado.status === 0) return candidato;
  }
  return undefined;
}

async function auditar(page, etiqueta) {
  await page.evaluate(axeSource);
  const resultado = await page.evaluate(() =>
    window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      rules: { 'label-content-name-mismatch': { enabled: true } },
    }),
  );
  return resultado.violations
    .filter((violacion) => impactosQueFallan.has(violacion.impact))
    .map((violacion) => {
      const ejemplo = violacion.nodes[0]?.html ?? '';
      return `${etiqueta}: ${violacion.id} (${violacion.impact}, ${violacion.nodes.length}) en ${ejemplo}`;
    });
}

async function revisarEscenario(browser, escenario) {
  const context = await browser.newContext({
    locale: 'es-CO',
    viewport: escenario.viewport,
    colorScheme: escenario.colorScheme,
  });
  await simularApi(context, { funcionalidades: CON_IMPORTACION, permisos: PERMISOS_VISUALES_ADMIN, superadmin: true });
  const page = await context.newPage();
  const fallos = [];
  try {
    await page.goto(`${baseUrl}/dashboard`, { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/dashboard/);

    for (const ruta of rutas) {
      const destino = new URL(ruta, baseUrl + '/');
      await page.goto(destino.href, { waitUntil: 'domcontentloaded' });
      await page.waitForURL(
        (url) =>
          url.pathname === destino.pathname &&
          [...destino.searchParams].every(([key, value]) => url.searchParams.get(key) === value),
      );
      if (ruta === 'admin') {
        // La raíz exterior de tableta también marca data-page para el layout.
        // Esperamos la vista diferida activa, no su contenedor.
        const vista = page.locator('app-admin > [data-page=admin]');
        await vista.waitFor({ state: 'visible' });
        assert.equal(await vista.count(), 1, 'Administración debe tener una sola vista activa');
        if (escenario.nombre === 'tableta claro') {
          assert.equal(
            await page.locator('app-admin[data-page=admin] > app-admin-tableta[data-page=admin]').count(),
            1,
          );
          console.log('PASS tableta: raíz de Administración y vista interna montadas');
        }
      }
      await page
        .locator('.workspace-page, .dashboard, .admin-page, fin-sin-seccion, main#contenido-principal')
        .first()
        .waitFor({ state: 'visible' });
      await page.waitForTimeout(1200);
      fallos.push(...(await auditar(page, `${escenario.nombre} /${ruta}`)));
    }
  } finally {
    await context.close();
  }
  if (!fallos.length) console.log(`PASS ${escenario.nombre}: ${rutas.length} rutas autenticadas`);
  return fallos;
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
    for (const escenario of escenarios) fallos.push(...(await revisarEscenario(browser, escenario)));
  } finally {
    await browser.close();
  }
  assert.equal(fallos.length, 0, `\nFallos graves de accesibilidad:\n${fallos.map((f) => `- ${f}`).join('\n')}`);
  console.log(`Accesibilidad: ${escenarios.length} escenarios, ${rutas.length} pantallas cada uno, sin fallos graves`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(stopServer);
