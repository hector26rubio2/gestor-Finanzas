import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { opcionesApiOffline, reenviarRespuestaOffline } from './proxy-offline-real.mjs';

const raiz = resolve(process.argv[2] ?? '');
assert.ok(process.argv[2], 'Indica el directorio browser de una compilación aislada.');
let origen = '',
  intentos = 0;
const usuario = 'offlineqa';
const clave = process.env.GF_OFFLINE_QA_PASSWORD;
assert.ok(clave, 'Usa únicamente la contraseña sintética del fixture en 5212');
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
    const opciones = opcionesApiOffline(req.method, req.url, req.headers);
    if (!opciones) {
      json(res, { error: 'Ruta de prueba no autorizada' }, 403);
      return;
    }
    if (path === '/api/v1/movements/sync' && req.method === 'POST') intentos++;
    const upstream = request(opciones, (remote) => reenviarRespuestaOffline(remote, res));
    res.on('close', () => upstream.destroy());
    upstream.on('error', () => {
      res.writeHead(502);
      res.end();
    });
    req.pipe(upstream);
    return;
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
  const call = async (method, path, data, headers = {}) => {
    const r = await contexto.request.fetch(origen + path, { method, data, headers });
    assert.ok(r.ok(), `${method} ${path} ${r.status()}: ${(await r.text()).slice(0, 200)}`);
    return r.status() === 204 ? null : await r.json();
  };
  const csrf = await call('GET', '/api/v1/auth/csrf');
  await call('POST', '/api/v1/auth/login', { userName: usuario, password: clave }, { 'X-CSRF-Token': csrf.token });
  const before = await call('GET', '/api/v1/bootstrap');
  assert.equal(before.session.user.email, 'offlineqa@example.test');
  const account = before.accounts.find((x) => x.name === 'Offline QA PG18');
  assert.ok(account);
  assert.ok(before.featureFlags.some((x) => x.key === 'offline.sync' && x.isEnabled));
  const saldo = (b) => b.balances.accounts.find((x) => x.account.id === account.id).balance.amount;
  const saldoInicial = Number(saldo(before));
  assert.ok(saldoInicial >= 1000);
  const descripcion = 'Gasto desde Chrome offline PG18 ' + crypto.randomUUID();
  const page = await contexto.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await page.goto(origen + '/settings?section=privacy', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('offline-settings')).toBeVisible({ timeout: 30000 });
  const frase = 'frase local real PG18, no credencial';
  await page.locator('#offline-secret').fill(frase);
  await page.locator('#offline-confirm').fill(frase);
  await page.getByTestId('offline-drafts-optin').check();
  await page.getByRole('button', { name: 'Guardar copia cifrada', exact: true }).click();
  await expect(page.getByText('Bóveda de borradores preparada.')).toBeVisible({ timeout: 60000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await contexto.setOffline(true);
  const vista = page.getByTestId('consulta-offline');
  await expect(vista).toBeVisible();
  await page.locator('#offline-unlock').fill(frase);
  await vista.getByRole('button', { name: 'Desbloquear copia' }).click();
  const panel = page.getByTestId('offline-drafts');
  await expect(panel).toBeVisible();
  await panel.locator('input[type=text]').nth(0).fill('1000');
  await panel.locator('input[type=text]').nth(1).fill(descripcion);
  await page.getByTestId('offline-draft-save').click();
  await expect(panel.getByTestId('offline-draft-row')).toContainText('Pendiente');
  assert.equal(intentos, 0);
  await expect(page.getByTestId('saldos-offline')).toContainText(String(saldoInicial));
  await contexto.setOffline(false);
  await expect(vista).toHaveCount(0, { timeout: 30000 });
  await page.goto(origen + '/settings?section=privacy', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('offline-drafts-online')).toBeVisible({ timeout: 30000 });
  await page.locator('#offline-drafts-unlock').fill(frase);
  await page.getByTestId('offline-drafts-review').click();
  await expect(page.getByTestId('offline-draft-row')).toContainText('Pendiente');
  await page.getByTestId('offline-drafts-authorize').click();
  assert.equal(intentos, 0);
  await page.getByTestId('offline-draft-sync').click();
  await expect(page.getByTestId('offline-draft-row')).toContainText('Confirmado', { timeout: 30000 });
  const after = await call('GET', '/api/v1/bootstrap');
  assert.equal(Number(saldo(after)), saldoInicial - 1000);
  assert.equal(intentos, 1);
  const token = await call('GET', '/api/v1/auth/csrf');
  const list = await call(
    'POST',
    '/api/v1/movements/search',
    { page: { page: 1, size: 100 } },
    { 'X-CSRF-Token': token.token, 'X-Organization-Id': before.session.organization.id },
  );
  const items = list.items ?? list;
  assert.equal(items.filter((x) => x.description === descripcion).length, 1);
  console.log(
    JSON.stringify({
      apiReal: 'PG18 dedicado',
      saldoAntes: saldo(before),
      saldoDespues: saldo(after),
      intentos,
      unMovimiento: true,
      errores,
    }),
  );
  await contexto.close();
} finally {
  await browser.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
