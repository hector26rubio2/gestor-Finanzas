import { chromium } from 'playwright-core';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { simularApi, TODOS_LOS_PERMISOS } from './api-simulada.mjs';

const base = process.env.UI_TEST_URL ?? 'http://127.0.0.1:4300';
const output = new URL('../artifacts/responsive/', import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const results = [];
const errors = [];
const sizes = [
  [390, 844],
  [768, 1024],
  [820, 1180],
  [1440, 900],
  [1920, 1080],
  [3440, 1440],
];
const requestedWidths = process.env.UI_TEST_WIDTHS?.split(',').map(Number);
try {
  for (const [width, height] of sizes.filter(([width]) => !requestedWidths || requestedWidths.includes(width))) {
    const context = await browser.newContext({ locale: 'es-CO', viewport: { width, height }, reducedMotion: 'reduce' });
    const funcionalidades = JSON.parse(
      await readFile(new URL('./fixtures/feature-flags.json', import.meta.url), 'utf8'),
    );
    await simularApi(context, {
      permisos: [...TODOS_LOS_PERMISOS, 'administracion.ver'],
      funcionalidades: [...funcionalidades.filter((flag) => flag.key !== 'admin'), { key: 'admin', isEnabled: true }],
    });
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    page.on('pageerror', (error) => errors.push(`${width}: ${error.message}`));
    for (const route of [
      'dashboard?vista=resumen',
      'dashboard',
      'movements',
      'accounts',
      'calendar',
      'people',
      'portfolio',
      'planning',
      'reports',
      'notifications',
      'admin',
      'settings',
    ]) {
      await page.goto(`${base}/${route}`, { waitUntil: 'domcontentloaded' });
      await page.locator('[data-responsive-content]').waitFor();
      await page.locator('[data-page], fin-sin-seccion').first().waitFor();
      await page.waitForTimeout(350);
      const metrics = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        mobileNav: getComputedStyle(document.querySelector('fin-mobile-navigation')).display !== 'none',
        summaryColumns: document.querySelector('[data-slot^="resumen-"]')
          ? getComputedStyle(document.querySelector('[data-slot^="resumen-"]')).gridTemplateColumns
          : null,
        layouts: Object.fromEntries(
          [
            '[data-visual="indicadores"]',
            'app-accounts-tab',
            'app-people-tab',
            'app-portfolio-tab',
            '[data-responsive-reports]',
            'app-preferences-tab > hlm-tabs',
          ].flatMap((selector) => {
            const element = document.querySelector(selector);
            return element ? [[selector, getComputedStyle(element).gridTemplateColumns]] : [];
          }),
        ),
      }));
      results.push({ width, route, ...metrics });
      await page.screenshot({
        path: new URL(`${width}-${route.replace(/[?=]/g, '-')}.png`, output).pathname.replace(/^\/(.:)/, '$1'),
        fullPage: true,
      });
      assert.equal(metrics.overflow, false, `${width}: ${route} horizontal overflow`);
      assert.equal(metrics.mobileNav, width < 768, `${width}: mobile navigation visibility`);
      if (width >= 1920) {
        for (const [selector, columns] of Object.entries(metrics.layouts)) {
          assert.ok(columns.split(' ').length >= 2, `${width}: ${selector} must use parallel columns`);
        }
      }
      assert.equal(new URL(page.url()).pathname, '/' + route.split('?')[0], 'Route redirected unexpectedly');
    }
    await page.goto(`${base}/accounts`, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-responsive-content]').waitFor();
    if (width < 768) {
      await page.locator('fin-mobile-navigation button').click();
      await page.locator('[data-slot="hoja-mas"]').waitFor();
      await page.keyboard.press('Escape');
      await page.locator('[data-slot="hoja-mas"]').waitFor({ state: 'hidden' });
      assert.ok(
        await page.locator('fin-mobile-navigation button').evaluate((el) => el === document.activeElement),
        'Drawer must restore focus',
      );
    }
    await page.goto(`${base}/movements`, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-responsive-content]').waitFor();
    await page
      .locator('button:visible', { hasText: /^\s*Nuevo movimiento\s*$/ })
      .or(page.locator('button[aria-label="Nuevo movimiento"]:visible'))
      .first()
      .click();
    const dialog = page.locator('[data-superficie]').first();
    await dialog.waitFor();
    const box = await dialog.boundingBox();
    assert.ok(
      box && box.x >= -1 && box.x + box.width <= width + 1 && box.height <= height + 1,
      `${width}: form outside viewport`,
    );
    await page.screenshot({ path: new URL(`${width}-form.png`, output).pathname.replace(/^\/(.:)/, '$1') });
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await page.goto(`${base}/dashboard?vista=resumen`, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-slot^="resumen-"]').waitFor();
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    await page.screenshot({
      path: new URL(`${width}-dark.png`, output).pathname.replace(/^\/(.:)/, '$1'),
      fullPage: true,
    });
    await context.close();
    console.log(`PASS ${width}: 12 routes, form, navigation, dark capture`);
  }
  assert.deepEqual(errors, [], 'Uncaught browser errors');
} finally {
  const reportName = requestedWidths ? `results-${requestedWidths.join('-')}.json` : 'results.json';
  await writeFile(new URL(reportName, output), JSON.stringify({ results, errors }, null, 2));
  await browser.close();
}
