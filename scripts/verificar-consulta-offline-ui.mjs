import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { construirArranque, sesionConPermisos, TODOS_LOS_PERMISOS } from './api-simulada.mjs';

const raiz = resolve(process.argv[2] ?? '');
assert.ok(process.argv[2], 'Indica el directorio browser de una compilación aislada.');
const banderas = JSON.parse(readFileSync(new URL('./fixtures/feature-flags.json', import.meta.url), 'utf8'));
const clases = JSON.parse(readFileSync(new URL('./fixtures/movement-kinds.json', import.meta.url), 'utf8'));
const session = {
  ...sesionConPermisos(TODOS_LOS_PERMISOS),
  sessionInstance: 'instancia-offline-sintetica',
  expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
};
const cuenta = {
  id: 'a0000000-0000-0000-0000-000000000001',
  name: 'Cuenta sintetica offline',
  kind: 3,
  currency: 'COP',
  institution: null,
  lastFour: null,
  isDefault: false,
  isActive: true,
  createdAt: '',
};
const tarjeta = {
  id: 'd0000000-0000-0000-0000-000000000001',
  name: 'Tarjeta sintetica',
  currency: 'COP',
  creditLimit: { amount: '800000', currency: 'COP' },
  cycle: { statementDay: 15, paymentDueDay: 28 },
  terms: null,
  issuer: null,
  lastFour: '1234',
  isActive: true,
  createdAt: '',
};
const dinero = (amount) => ({ amount, currency: 'COP' });
const boot = construirArranque(session, banderas, { accounts: [cuenta], cards: [tarjeta], movementKinds: clases });
boot.balances = {
  asOf: '2026-12-23',
  accounts: [{ account: { id: cuenta.id, name: cuenta.name }, balance: dinero('905800'), asOf: '2026-12-23' }],
  cards: [{ cardId: tarjeta.id, debt: dinero('120000') }],
};
let origen = '',
  boots = 0,
  autorizado = true,
  escrituras = 0;
const otrasPeticiones = [];
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};
function json(res, value, status = 200) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(value));
}
const server = createServer(async (req, res) => {
  const url = new URL(req.url, origen || 'http://127.0.0.1');
  const path = url.pathname;
  if (path === '/config.js') {
    res.writeHead(200, { 'content-type': types['.js'], 'cache-control': 'no-store' });
    res.end(`window.__FINANZAS_CONFIG__={apiBaseUrl:${JSON.stringify(origen)}}`);
    return;
  }
  if (path.startsWith('/api/v1/')) {
    if (path === '/api/v1/bootstrap') {
      boots++;
      return autorizado ? json(res, boot) : json(res, { title: 'Sesión vencida' }, 401);
    }
    if (path === '/api/v1/session') return autorizado ? json(res, session) : json(res, {}, 401);
    if (path === '/api/v1/auth/methods') return json(res, { password: true, google: false, rememberDevice: true });
    if (path === '/api/v1/auth/csrf') return json(res, { token: 'ficticio' });
    if (path === '/api/v1/client-errors') {
      const cuerpo = [];
      for await (const parte of req) cuerpo.push(parte);
      const mensaje = JSON.parse(Buffer.concat(cuerpo).toString('utf8')).message;
      otrasPeticiones.push([req.method, path, mensaje]);
      res.writeHead(204);
      res.end();
      return;
    }
    if (path === '/api/v1/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      res.end();
      return;
    }
    if (path === '/api/v1/movements/search')
      return json(res, { items: [], page: 1, size: 25, total: 0, totalPages: 0, hasNext: false });
    if (path.startsWith('/api/v1/preferences')) return json(res, null);
    if (path === '/api/v1/dashboard')
      return json(res, {
        period: {
          income: dinero('0'),
          expense: dinero('0'),
          net: dinero('0'),
          period: { start: '2026-12-01', end: '2026-12-23' },
        },
        accounts: [],
        cards: [],
        topCategories: [],
        series: [],
        asOf: '2026-12-23',
      });
    if (req.method !== 'GET') {
      otrasPeticiones.push([req.method, path]);
      if (!path.startsWith('/api/v1/errors') && !path.startsWith('/api/v1/me/errors')) escrituras++;
      return json(res, {}, 400);
    }
    return json(res, []);
  }
  try {
    const candidato = resolve(raiz, '.' + decodeURIComponent(path));
    assert.ok(candidato === raiz || candidato.startsWith(raiz + sep));
    const existe = await stat(candidato).then(
      (s) => s.isFile(),
      () => false,
    );
    const file = existe ? candidato : resolve(raiz, 'index.html');
    const body = await readFile(file);
    res.writeHead(200, {
      'content-type': types[extname(file)] ?? 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
origen = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const contexto = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
  });
  await contexto.addInitScript(() => {
    try {
      localStorage.setItem('finanzas.tutorial.al-entrar', 'false');
    } catch {}
  });
  // El servidor local suministra todos los datos; ningún endpoint financiero
  // ni navegador externo debe salir del origen ficticio.
  await contexto.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, (r) => r.abort());
  const page = await contexto.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await page.goto(origen + '/settings?section=privacy', { waitUntil: 'domcontentloaded' });
  const configuracion = page.getByTestId('offline-settings');
  await expect(configuracion).toBeVisible({ timeout: 30000 });
  assert.equal(await page.evaluate(() => localStorage.getItem('finanzas.consulta-offline.epoca.v1')), null);
  const antes = boots;
  const secreto = 'frase sintetica consulta 2026';
  await page.locator('#offline-secret').fill(secreto);
  await page.locator('#offline-confirm').fill(secreto);
  await configuracion.getByRole('button', { name: 'Guardar copia cifrada', exact: true }).click();
  await expect(configuracion.getByText('Copia cifrada guardada en este navegador.')).toBeVisible({ timeout: 60000 });
  assert.ok(boots > antes, 'la acción explícita obtiene confirmación online');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, { timeout: 45000 });
  await contexto.setOffline(true);
  const vista = page.getByTestId('consulta-offline');
  await expect(page.locator('fin-shell')).toBeVisible();
  await expect(vista).toHaveCount(0);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(vista).toBeVisible({ timeout: 10000 });
  await expect(page.locator('fin-shell')).toHaveCount(0);
  await page.locator('#offline-unlock').fill('frase incorrecta muy larga');
  await vista.getByRole('button', { name: 'Desbloquear copia' }).click();
  await expect(vista.getByRole('alert')).toContainText('No se pudo desbloquear');
  await page.locator('#offline-unlock').fill(secreto);
  await vista.getByRole('button', { name: 'Desbloquear copia' }).click();
  await expect(page.getByTestId('saldos-offline')).toContainText('905800');
  await expect(page.getByTestId('saldos-offline')).toContainText('120000');
  await expect(vista).toContainText('Copia guardada:');
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'móvil sin desbordamiento');
  await page.reload({ waitUntil: 'domcontentloaded' });
  try {
    await expect(vista).toBeVisible({ timeout: 10000 });
  } catch (error) {
    console.log(
      'Recarga desconectada diagnóstico:',
      JSON.stringify({
        errores,
        texto: (await page.locator('body').innerText()).slice(0, 500),
        cache: await page.evaluate(async () => ({
          online: navigator.onLine,
          control: !!navigator.serviceWorker.controller,
          caches: await Promise.all(
            (await caches.keys()).map(async (k) => [k, (await (await caches.open(k)).keys()).length]),
          ),
        })),
      }),
    );
    throw error;
  }
  await expect(page.getByTestId('saldos-offline')).toHaveCount(0);
  await page.locator('#offline-unlock').fill(secreto);
  await vista.getByRole('button', { name: 'Desbloquear copia' }).click();
  await expect(page.getByTestId('saldos-offline')).toContainText('905800');
  const bootAntes = boots;
  await contexto.setOffline(false);
  await expect(vista).toHaveCount(0, { timeout: 30000 });
  await expect.poll(() => boots).toBeGreaterThan(bootAntes);
  await expect(page.locator('fin-shell')).toBeVisible({ timeout: 30000 });
  console.log('Reconexión completada', JSON.stringify({ escrituras, otrasPeticiones, errores, boots }));
  assert.equal(escrituras, 0);
  // La revocación online invalida la copia, aunque la frase sea correcta.
  await contexto.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(vista).toBeVisible({ timeout: 10000 });
  await page.locator('#offline-unlock').fill(secreto);
  await vista.getByRole('button', { name: 'Desbloquear copia' }).click();
  await expect(page.getByTestId('saldos-offline')).toContainText('905800');
  autorizado = false;
  await contexto.setOffline(false);
  await expect(vista).toHaveCount(0, { timeout: 30000 });
  await expect(page).toHaveURL(/\/login/, { timeout: 30000 });
  await expect(page.locator('fin-shell')).toHaveCount(0, { timeout: 30000 });
  await contexto.setOffline(true);
  await expect(vista).toBeVisible();
  await expect(vista.getByText('No hay una copia local vigente.', { exact: false })).toBeVisible();
  await expect(page.locator('#offline-unlock')).toHaveCount(0);
  const resultados = {
    optIn: true,
    confirmacionOnline: true,
    desbloqueo: true,
    claveIncorrectaRechazada: true,
    soloLectura: true,
    movilSinDesbordamiento: true,
    recargaPwaOffline: true,
    reconexionRevalida: true,
    invalida401: true,
    escrituras,
    otrasPeticiones,
    boots,
    errores,
  };
  await contexto.close();
  // Nuevo perfil: logout offline de una pestaña revoca la copia en todas.
  autorizado = true;
  const dos = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'es-CO' });
  await dos.addInitScript(() => {
    try {
      localStorage.setItem('finanzas.tutorial.al-entrar', 'false');
    } catch {}
  });
  await dos.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, (r) => r.abort());
  const a = await dos.newPage();
  const b = await dos.newPage();
  await a.goto(origen + '/settings?section=privacy', { waitUntil: 'domcontentloaded' });
  await expect(a.getByTestId('offline-settings')).toBeVisible({ timeout: 30000 });
  await a.locator('#offline-secret').fill(secreto);
  await a.locator('#offline-confirm').fill(secreto);
  await a.getByRole('button', { name: 'Guardar copia cifrada', exact: true }).click();
  await expect(a.getByText('Copia cifrada guardada en este navegador.')).toBeVisible({ timeout: 60000 });
  await b.goto(origen + '/settings?section=privacy', { waitUntil: 'domcontentloaded' });
  await expect(b.getByTestId('offline-settings')).toBeVisible({ timeout: 30000 });
  for (const p of [a, b]) await p.waitForFunction(() => !!navigator.serviceWorker.controller, { timeout: 45000 });
  await dos.setOffline(true);
  for (const p of [a, b]) {
    await p.reload({ waitUntil: 'domcontentloaded' });
    await expect(p.getByTestId('consulta-offline')).toBeVisible({ timeout: 10000 });
    await p.locator('#offline-unlock').fill(secreto);
    await p.getByRole('button', { name: 'Desbloquear copia' }).click();
    await expect(p.getByTestId('saldos-offline')).toContainText('905800');
  }
  const bootAntesCierre = boots;
  await a.getByRole('button', { name: 'Cerrar sesión en este dispositivo' }).click();
  for (const p of [a, b]) {
    await expect(p.getByTestId('saldos-offline')).toHaveCount(0);
    await expect(p.getByText('No hay una copia local vigente.', { exact: false })).toBeVisible();
  }
  await dos.setOffline(false);
  for (const p of [a, b]) {
    await expect(p.locator('fin-shell')).toHaveCount(0);
    await expect(p.getByTestId('consulta-offline')).toHaveCount(0);
    await expect(p).toHaveURL(/\/login/);
  }
  assert.equal(boots, bootAntesCierre, 'logout offline niega reautenticación automática en ambas pestañas');
  assert.equal(escrituras, 0);
  await dos.close();
  console.log(
    JSON.stringify(
      { ...resultados, cierreDosPestanas: true, noRestauraSesionTrasCierre: true, escrituras, otrasPeticiones, boots },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
