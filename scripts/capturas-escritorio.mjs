import { chromium } from 'playwright-core';
import { mkdir, readFile } from 'node:fs/promises';
import { simularApi, TODOS_LOS_PERMISOS } from './api-simulada.mjs';

const base = process.env.UI_TEST_URL ?? 'http://127.0.0.1:4300';
const destino = process.env.CAPTURAS_DIR ?? new URL('../artifacts/escritorio/', import.meta.url).pathname.slice(1);
const rutas = (
  process.env.RUTAS ??
  'dashboard,movements,accounts,calendar,people,portfolio,planning,reports,notifications,preferences,admin'
).split(',');
const tamanos = (process.env.TAMANOS ?? '1440x900,2560x1440').split(',').map((t) => t.split('x').map(Number));
const tema = process.env.TEMA ?? 'light';
const movimiento = process.env.REDUCIR_MOVIMIENTO ?? 'reduce';

async function contextoCompleto(navegador, ancho, alto) {
  const contexto = await navegador.newContext({
    locale: 'es-CO',
    viewport: { width: ancho, height: alto },
    reducedMotion: movimiento,
    colorScheme: tema === 'dark' ? 'dark' : 'light',
  });
  const funcionalidades = JSON.parse(await readFile(new URL('./fixtures/feature-flags.json', import.meta.url), 'utf8'));
  const administracion = [
    'administracion.ver',
    'administracion.auditoria.listar',
    'administracion.banderas.listar',
    'administracion.capacidades.listar',
    'administracion.errores.listar',
    'administracion.organizaciones.listar',
    'administracion.roles.listar',
    'administracion.usuarios.listar',
  ];
  await simularApi(contexto, {
    permisos: [...new Set([...TODOS_LOS_PERMISOS, ...administracion])],
    funcionalidades: [...funcionalidades.filter((f) => f.key !== 'admin'), { key: 'admin', isEnabled: true }],
  });
  return contexto;
}

async function medir(pagina) {
  return pagina.evaluate(async () => {
    const raiz = document.scrollingElement;
    raiz.scrollTop = 400;
    window.scrollTo(0, 400);
    const paginaScroll = Math.max(raiz.scrollTop, window.scrollY);
    const principal = document.querySelector('#contenido-principal');
    const principalScroll = principal ? ((principal.scrollTop = 400), principal.scrollTop) : 0;
    const columnas = [...document.querySelectorAll('main *')]
      .filter((el) => {
        const estilo = getComputedStyle(el);
        return /(auto|scroll)/.test(estilo.overflowY) && el.scrollHeight > el.clientHeight + 2 && el.clientHeight > 80;
      })
      .map(
        (el) =>
          `${el.tagName.toLowerCase()}[${el.getAttribute('data-slot') ?? ''}] ${el.clientHeight}/${el.scrollHeight}`,
      );
    const pequenos = [
      ...document.querySelectorAll('main button, main a, main [role=tab], main [role=option], main input, main select'),
    ]
      .filter((el) => {
        const c = el.getBoundingClientRect();
        return c.width && c.height && (c.width < 24 || c.height < 24) && getComputedStyle(el).visibility !== 'hidden';
      })
      .slice(0, 6)
      .map(
        (el) =>
          `${el.tagName.toLowerCase()}.${(el.getAttribute('data-slot') ?? el.className ?? '').toString().slice(0, 30)} ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`,
      );
    raiz.scrollTop = 0;
    if (principal) principal.scrollTop = 0;
    return { paginaScroll, principalScroll, columnas, pequenos };
  });
}

await mkdir(destino, { recursive: true });
const navegador = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const errores = [];
try {
  for (const [ancho, alto] of tamanos) {
    const contexto = await contextoCompleto(navegador, ancho, alto);
    const pagina = await contexto.newPage();
    pagina.on('pageerror', (e) => errores.push(e.message));
    for (const ruta of rutas) {
      await pagina.goto(`${base}/${ruta}`, { waitUntil: 'domcontentloaded' });
      await pagina.locator('[data-page]').first().waitFor();
      await pagina.waitForTimeout(1200);
      const nombre = `${ruta.replace(/[/?=&]/g, '-')}-${ancho}x${alto}-${tema}.png`;
      await pagina.screenshot({ path: `${destino}${nombre}` });
      const m = await medir(pagina);
      const marca = m.paginaScroll > 0 || m.principalScroll > 0 ? ' PAGINA-SCROLLEA' : '';
      console.log(
        `${nombre}${marca} pag=${m.paginaScroll} main=${m.principalScroll} cols=[${m.columnas.join('; ')}] chicos=[${m.pequenos.join('; ')}]`,
      );
    }
    await contexto.close();
  }
} finally {
  await navegador.close();
}
if (errores.length) console.log('errores de pagina:', [...new Set(errores)].slice(0, 5));
