import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { simularApi, TODOS_LOS_PERMISOS } from './api-simulada.mjs';

const PERMISOS_DE_ADMINISTRACION = [
  'administracion.ver',
  'administracion.usuarios.listar',
  'administracion.organizaciones.listar',
  'administracion.roles.listar',
];
const base = process.env.UI_TEST_URL ?? 'http://127.0.0.1:4350';
const salida = process.env.CAPTURAS_SALIDA ?? join(import.meta.dirname, '..', 'artifacts', 'rediseno-cd-v2');
const vistas = ['people', 'portfolio', 'planning', 'reports', 'notifications', 'admin', 'settings'];
const tamanos = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 1000 },
  { width: 2560, height: 1440 },
];
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});

try {
  for (const colorScheme of ['light', 'dark']) {
    for (const viewport of tamanos) {
      const context = await browser.newContext({ locale: 'es-CO', viewport, colorScheme, reducedMotion: 'reduce' });
      await simularApi(context, { permisos: [...TODOS_LOS_PERMISOS, ...PERMISOS_DE_ADMINISTRACION], conDatos: true });
      const page = await context.newPage();
      for (const vista of vistas) {
        await page.goto(`${base}/${vista}`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(750);
        const carpeta = join(salida, colorScheme, String(viewport.width));
        await mkdir(carpeta, { recursive: true });
        await page.screenshot({ path: join(carpeta, `${vista}.png`), fullPage: true });
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
}
