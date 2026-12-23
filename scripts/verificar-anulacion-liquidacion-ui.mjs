import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { simularApi, TODOS_LOS_PERMISOS } from './api-simulada.mjs';

const entrada = process.argv[2] ?? '';
const reutilizar = entrada.startsWith('http://127.0.0.1:');
const raiz = resolve(reutilizar ? '.' : entrada);
assert.ok(process.argv[2], 'Indicar build aislado.');
const tipos = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
const server = createServer(async (req, res) => {
  try {
    let archivo = resolve(raiz, '.' + new URL(req.url, 'http://127.0.0.1').pathname);
    if (!archivo.startsWith(raiz + sep) && archivo !== raiz) throw new Error('Ruta inválida');
    if (!(await stat(archivo).catch(() => null))?.isFile()) archivo = resolve(raiz, 'index.html');
    res.writeHead(200, { 'content-type': tipos[extname(archivo)] ?? 'application/octet-stream' });
    res.end(await readFile(archivo));
  } catch {
    res.writeHead(404);
    res.end();
  }
});
if (!reutilizar) await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origen = reutilizar ? entrada : 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const dinero = (amount) => ({ amount, currency: 'COP' });
const id = 'c0000000-0000-0000-0000-000000000010';
const corte = {
  id,
  counterparty: { id: '30000000-0000-0000-0000-000000000001', name: 'Ana Torres' },
  period: { start: '2026-12-01', end: '2026-12-23' },
  cutOff: '2026-12-23',
  currency: 'COP',
  openingBalance: dinero('2000'),
  charges: dinero('1000'),
  interest: dinero('0'),
  payments: dinero('0'),
  adjustments: dinero('0'),
  closingBalance: dinero('3000'),
  formulaVersion: 1,
  lines: [],
  issuedAt: '2026-12-23T13:00:00Z',
};
try {
  for (const [width, height, permitido] of [
    [390, 844, true],
    [768, 1024, true],
    [1024, 768, true],
    [1440, 900, true],
    [3440, 1440, true],
    [1440, 900, false],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      locale: 'es-CO',
      timezoneId: 'America/Bogota',
      serviceWorkers: 'block',
    });
    const permisos = TODOS_LOS_PERMISOS.filter((p) => permitido || p !== 'personas.liquidaciones.deshabilitar');
    await simularApi(context, { permisos });
    await context.route('**/api/v1/auth/csrf', (r) => r.fulfill({ json: { token: 'sintetico' } }));
    let guardado = corte,
      posts = 0;
    await context.route('**/api/v1/settlements*', (r) =>
      r.fulfill({ json: { items: [guardado], size: 25, hasNext: false, total: 1 } }),
    );
    await context.route('**/api/v1/settlements/' + id + '/cancel', async (r) => {
      posts++;
      assert.deepEqual(r.request().postDataJSON(), { reason: 'Rectificación de prueba' });
      guardado = {
        ...corte,
        cancelledAt: '2026-12-23T15:00:00Z',
        cancelledBy: 'actor',
        cancellationReason: 'Rectificación de prueba',
      };
      await r.fulfill({ json: guardado });
    });
    const page = await context.newPage();
    await page.goto(origen + '/people');
    const persona = page.locator('[data-slot=fila-de-persona]').filter({ hasText: 'Ana Torres' }).first();
    await persona.waitFor({ state: 'visible', timeout: 20000 });
    await persona.click();
    // Las fichas locales de móvil y tableta ofrecen Ver detalle para abrir el inspector común.
    const editar = page.locator('[data-slot=editar-persona]').first();
    if ((await editar.count()) && (await editar.isVisible())) await editar.click();
    const ficha = page.locator('[data-slot=liquidacion-detalle]');
    await expect(ficha).toHaveCount(1, { timeout: 15000 });
    // Abrir por interacción real, también en ultrawide.
    const grupo = page.locator('[data-slot=liquidaciones-ultra]');
    if ((await grupo.count()) && !(await grupo.evaluate((n) => n.open)))
      await grupo.locator(':scope > summary').click();
    await ficha.locator(':scope > summary').click();
    await expect(ficha).toContainText('3.000');
    const boton = ficha.locator('[data-slot=anular-liquidacion]');
    if (permitido) {
      await expect(boton).toBeVisible();
      await boton.click();
      const confirmar = ficha.locator('[data-slot=confirmar-anular-liquidacion]');
      await expect(confirmar).toBeDisabled();
      assert.equal(posts, 0);
      await ficha.locator('textarea').fill('Rectificación de prueba');
      await expect(confirmar).toBeEnabled();
      await confirmar.click();
      await expect(ficha).toContainText('Anulada');
      await expect(ficha).toContainText('Rectificación de prueba');
      await expect(ficha).toContainText('3.000');
      await expect(boton).toHaveCount(0);
      assert.equal(posts, 1);
    } else {
      await expect(boton).toHaveCount(0);
      assert.equal(posts, 0);
    }
    const excede = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    assert.equal(excede, false, 'Overflow de página');
    console.log(width + 'x' + height + ', permiso ' + permitido + ': OK');
    await context.close();
  }
} finally {
  await browser.close();
  if (!reutilizar) server.close();
}
