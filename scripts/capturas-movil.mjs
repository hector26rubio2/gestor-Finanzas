import { chromium } from 'playwright-core';
import { mkdir, readFile } from 'node:fs/promises';
import { simularApi, TODOS_LOS_PERMISOS } from './api-simulada.mjs';

const base = process.env.UI_TEST_URL ?? 'http://127.0.0.1:4300';
const destino = process.env.CAPTURAS_DIR ?? new URL('../artifacts/movil/', import.meta.url).pathname.slice(1);
const ancho = Number(process.env.ANCHO ?? 390);
const temas = (process.env.TEMAS ?? 'light').split(',');
const rutas = (
  process.env.RUTAS ??
  'dashboard,movements,accounts,calendar,people,portfolio,planning,reports,notifications,admin,settings'
).split(',');

await mkdir(destino, { recursive: true });
const navegador = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const errores = [];
try {
  for (const tema of temas) {
    const contexto = await navegador.newContext({
      locale: 'es-CO',
      viewport: { width: ancho, height: 844 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'reduce',
      colorScheme: tema === 'dark' ? 'dark' : 'light',
    });
    const funcionalidades = JSON.parse(
      await readFile(new URL('./fixtures/feature-flags.json', import.meta.url), 'utf8'),
    );
    await simularApi(contexto, {
      permisos: [...TODOS_LOS_PERMISOS, 'administracion.ver'],
      funcionalidades: [...funcionalidades.filter((f) => f.key !== 'admin'), { key: 'admin', isEnabled: true }],
    });
    const pagina = await contexto.newPage();
    pagina.setDefaultNavigationTimeout(60000);
    pagina.on('pageerror', (error) => errores.push(error.message));
    for (const ruta of rutas) {
      await pagina.goto(`${base}/${ruta}`, { waitUntil: 'domcontentloaded' });
      await pagina.locator('[data-page], fin-sin-seccion').first().waitFor();
      await pagina.waitForTimeout(900);
      const desborda = await pagina.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      );
      const nombre = `${ruta.replaceAll('/', '-')}-${tema}-${ancho}.png`;
      await pagina.screenshot({ path: `${destino}${nombre}`, fullPage: true });
      console.log(`${nombre}${desborda ? ' DESBORDA' : ''}`);
    }
    await contexto.close();
  }
} finally {
  await navegador.close();
}
if (errores.length) console.log('errores:', [...new Set(errores)].join(' | '));
