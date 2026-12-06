import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { simularApi } from './api-simulada.mjs';

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const output = join(import.meta.dirname, '..', 'artifacts', 'notifications-devices');
await mkdir(output, { recursive: true });
try {
  for (const colorScheme of ['light', 'dark']) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      colorScheme,
      reducedMotion: 'reduce',
    });
    await simularApi(context);
    const page = await context.newPage();
    const errors = [];
    let loads = 0;
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (request.method() === 'GET' && request.url().includes('/api/v1/notifications')) loads++;
    });
    await page.goto(`${process.env.UI_TEST_URL ?? 'http://127.0.0.1:4300'}/notifications`, {
      waitUntil: 'domcontentloaded',
    });
    await page.locator('[data-slot="notificaciones-movil"] li h3').first().waitFor();
    const initialLoads = loads;
    for (const [width, device] of [
      [390, 'movil'],
      [820, 'tableta'],
      [1440, 'escritorio'],
      [2560, 'ultra'],
    ]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      await page.locator(`[data-slot="notificaciones-${device}"]`).waitFor();
      const items = page.locator('fin-notificaciones-lista li h3');
      await items.first().waitFor();
      if (device !== 'movil') {
        await items.last().getByRole('button').click();
        assert.equal(
          (await page.locator('[data-slot="aviso-detalle"] h2').textContent()).trim(),
          (await items.last().textContent()).trim(),
        );
      }
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
        false,
        `${device}: horizontal overflow`,
      );
      assert.equal(loads, initialLoads, `${device}: resizing must not reload notifications`);
      await page.screenshot({ path: join(output, `${colorScheme}-${device}.png`), fullPage: true });
    }
    assert.deepEqual(errors, []);
    console.log(`PASS ${colorScheme}: four layouts, selection, resize without duplicate requests`);
    await context.close();
  }
} finally {
  await browser.close();
}
