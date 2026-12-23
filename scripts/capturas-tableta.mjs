import { chromium } from 'playwright-core';
import { mkdir, readFile } from 'node:fs/promises';
import { simularApi, TODOS_LOS_PERMISOS } from './api-simulada.mjs';

const ORGANIZACIONES = [
  { id: '10000000-0000-0000-0000-000000000001', name: 'Espacio de prueba', slug: 'prueba' },
  { id: '10000000-0000-0000-0000-000000000002', name: 'Familia Gómez', slug: 'familia' },
];
const INVITACIONES = [
  { organizationId: '10000000-0000-0000-0000-000000000003', organizationName: 'Club de ahorro', roleName: 'Lector' },
];
const PERMISOS_DE_ADMIN = [
  'administracion.ver',
  'administracion.auditoria.listar',
  'administracion.banderas.editar',
  'administracion.banderas.listar',
  'administracion.capacidades.editar',
  'administracion.capacidades.listar',
  'administracion.errores.editar',
  'administracion.errores.listar',
  'administracion.organizaciones.crear',
  'administracion.organizaciones.editar',
  'administracion.organizaciones.listar',
  'administracion.roles.crear',
  'administracion.roles.editar',
  'administracion.roles.eliminar',
  'administracion.roles.listar',
  'administracion.usuarios.deshabilitar',
  'administracion.usuarios.editar',
  'administracion.usuarios.listar',
  'administracion.usuarios.organizacion.editar',
];
const PERFIL_POR_ESCENA = { bienvenida: 'lector', 'selector-organizacion': 'organizaciones' };

const base = process.env.UI_TEST_URL ?? 'http://127.0.0.1:4300';
const destino = process.env.CAPTURAS_DIR ?? new URL('../artifacts/tableta/', import.meta.url).pathname.slice(1);
const rutas = (process.env.RUTAS ?? 'dashboard,movements').split(',');
const escenas = (process.env.ESCENAS ?? '')
  .split(',')
  .filter(Boolean)
  .map((valor) => (valor.includes(':') ? valor.split(':') : ['movements', valor]));
const tamanos = (process.env.TAMANOS ?? '600x960,768x1024,820x1180,1024x768,1180x820,1279x800')
  .split(',')
  .map((tamano) => tamano.split('x').map(Number));
const temas = (process.env.TEMAS ?? 'light,dark,sand').split(',');
const temaPropioSoloEn = new Set(['768', '1024']);

const ESCENAS = {
  'nuevo-movimiento': async (pagina) => {
    await pagina
      .getByRole('button', { name: /nuevo movimiento|new movement/i })
      .first()
      .click();
    await pagina
      .getByRole('tab', { name: /gasto/i })
      .first()
      .click()
      .catch(() => undefined);
  },
  'detalle-movimiento': async (pagina) => {
    await pagina.locator('[data-slot="fila-de-movimiento"]').first().click();
  },
  'movimiento-seleccionado': async (pagina) => {
    await pagina.locator('[data-slot="fila-de-movimiento"]').nth(1).click();
    await pagina.keyboard.press('ArrowDown');
  },
  'filtros-abiertos': async (pagina) => {
    const boton = pagina.locator('[data-slot="abrir-filtros"]').first();
    const riel = pagina.locator('[data-slot="riel-filtro"]').filter({ visible: true }).nth(2);
    if (await boton.count()) await boton.click();
    else if (await riel.count()) await riel.click();
    else await pagina.locator('[data-slot="opcion-de-filtro"]').nth(5).click();
  },
  filtros: async (pagina) => {
    await pagina.locator('[data-slot="abrir-filtros"]').first().click();
  },
  'cuenta-detalle': async (pagina) => {
    await pagina.locator('[data-slot="fila-de-cuenta"]').first().click();
  },
  'tarjeta-detalle': async (pagina) => {
    await pagina.locator('[data-slot="carrusel-de-tarjetas"] button').first().click();
  },
  'cuenta-nueva': async (pagina) => {
    await abrirMenuDeCabecera(pagina, /nueva cuenta/i);
  },
  'tarjeta-nueva': async (pagina) => {
    await abrirMenuDeCabecera(pagina, /nueva tarjeta/i);
  },
  dia: async (pagina) => {
    await pagina.locator('[data-slot="calendar-day"]').nth(15).click();
  },
  ficha: async (pagina) => {
    await pagina.locator('[data-slot="fila-de-persona"]').first().click();
  },
  'pago-deuda': async (pagina) => {
    if (!(await pagina.locator('[data-slot="abonar-deuda"]').count()))
      await pagina.locator('[data-slot="fila-de-persona"]').first().click();
    await pagina.locator('[data-slot="abonar-deuda"]').first().click();
  },
  'persona-nueva': async (pagina) => {
    await abrirMenuDeCabecera(pagina, /^persona$/i);
  },
  inversion: async (pagina) => {
    await pagina.locator('[data-slot="fila-de-inversion"]').first().click();
  },
  'inversion-nueva': async (pagina) => {
    await abrirMenuDeCabecera(pagina, /inversión/i);
  },
  operacion: async (pagina) => {
    await pagina.locator('[data-slot="fila-de-inversion"]').first().click();
    await pagina.locator('[data-slot="editar-inversion"]').first().click();
    await pagina
      .getByRole('button', { name: /operación/i })
      .first()
      .click();
  },
  'plan-simulador': async (pagina) => {
    if (await irASeccionDelPlan(pagina, 2)) return;
    await pagina.locator('[data-slot="abrir-simulador"]').first().click();
  },
  'plan-metas': async (pagina) => {
    await irASeccionDelPlan(pagina, 1);
  },
  'plan-escenarios': async (pagina) => {
    if (await irASeccionDelPlan(pagina, 3)) return;
    await pagina.locator('[data-slot="abrir-simulador"]').first().click();
    await pagina.waitForTimeout(600);
    await pagina
      .getByRole('tab', { name: /compra|purchase/i })
      .first()
      .click()
      .catch(() => undefined);
  },
  'plan-presupuesto': async (pagina) => {
    await pagina
      .getByRole('button', { name: /editar|edit/i })
      .first()
      .click();
  },
  'pag-explorador': async (pagina) => {
    await pagina.waitForTimeout(1500);
    await pagina
      .getByRole('tab', { name: /explorador|explorer/i })
      .first()
      .click();
    await pagina
      .waitForFunction(() => !document.body.innerText.includes('Cargando movimientos'), null, { timeout: 30000 })
      .catch(() => undefined);
  },
  'reporte-resumen-filtros': async (pagina) => {
    const abrir = pagina.locator('[data-slot="abrir-filtros"]');
    if (await abrir.count()) await abrir.first().click();
  },
  'reporte-filtros': async (pagina) => {
    await pagina.waitForTimeout(1500);
    await pagina
      .getByRole('tab', { name: /explorador|explorer/i })
      .first()
      .click();
    await pagina.waitForTimeout(800);
    const abrir = pagina.locator('[data-slot="abrir-filtros"]');
    if (await abrir.count()) await abrir.first().click();
    else if (!(await pagina.locator('[data-slot="filtros-laterales"]').count()))
      await pagina.locator('[data-slot="chip-de-filtro"], [data-tour="explorador-filtros"] button').first().click();
  },
  'notif-todas': async (pagina) => {
    await pagina
      .getByRole('tab', { name: /todas|all/i })
      .or(pagina.getByRole('radio', { name: /^todas\b|^all\b/i }))
      .first()
      .click();
  },
  'notif-detalle': async (pagina) => {
    await pagina.locator('[data-slot="aviso-tableta"], ul li button').nth(1).click();
  },
  'ajuste-tema': async (pagina) => {
    await pagina.locator('[data-tour="preferencias-tema"] button').first().click();
  },
  'ajuste-idioma': async (pagina) => {
    await pagina.locator('[data-tour="preferencias-idioma"] button').first().click();
  },
  'ajuste-moneda': async (pagina) => {
    await pagina
      .getByRole('button', { name: /moneda|currency/i })
      .first()
      .click();
  },
  'ajuste-fuente': async (pagina) => {
    await pagina
      .getByRole('button', { name: /tipograf|font/i })
      .first()
      .click();
  },
  'ajuste-densidad': async (pagina) => {
    await pagina.locator('[data-tour="preferencias-densidad"] button').first().click();
  },
  'admin-usuario': async (pagina) => {
    await pagina
      .locator('[data-slot="fila-de-miembro"], [data-slot="tabla-de-usuarios"] tbody tr button')
      .first()
      .click();
  },
  'admin-rol': async (pagina) => {
    await pagina
      .locator('[data-tour="admin-roles"] tbody tr button, app-admin-lista-movil [data-slot="lista-movil"] li button')
      .first()
      .click();
  },
  'movimiento-gasto': async (pagina) => {
    await ESCENAS['nuevo-movimiento'](pagina);
  },
  'movimiento-credito': async (pagina) => {
    await pagina
      .getByRole('button', { name: /nuevo movimiento|new movement/i })
      .first()
      .click();
    await pagina
      .getByRole('tab', { name: /ingreso/i })
      .first()
      .click();
    await pagina
      .locator('[data-tour="form-operacion"] [data-slot="select-trigger"], [data-tour="form-operacion"] button')
      .first()
      .click();
    await pagina
      .getByRole('option', { name: /crédito|credito/i })
      .first()
      .click();
  },
  'pref-0': (pagina) => abrirSeccionDePreferencias(pagina, 0),
  'pref-1': (pagina) => abrirSeccionDePreferencias(pagina, 1),
  'pref-2': (pagina) => abrirSeccionDePreferencias(pagina, 2),
  'pref-3': (pagina) => abrirSeccionDePreferencias(pagina, 3),
  'pref-4': (pagina) => abrirSeccionDePreferencias(pagina, 4),
  'pref-5': (pagina) => abrirSeccionDePreferencias(pagina, 5),
  'pref-6': (pagina) => abrirSeccionDePreferencias(pagina, 6),
  'pref-7': (pagina) => abrirSeccionDePreferencias(pagina, 7),
  'admin-ficha': async (pagina) => {
    await pagina
      .locator('[data-slot="fila-de-usuario"], [data-slot="tabla-de-usuarios"] tbody tr button')
      .first()
      .click();
  },
  ver: async () => undefined,
  bienvenida: async () => undefined,
  paleta: async (pagina) => {
    await pagina.keyboard.press('/');
  },
  'selector-organizacion': async (pagina) => {
    await pagina.locator('[data-testid="cambiar-organizacion"]').first().click();
  },
  'reporte-problema': async (pagina) => {
    await pagina.locator('[data-slot=profile-trigger]').click();
    await pagina
      .getByRole('button', { name: /reportar|report/i })
      .first()
      .click();
  },
  valoracion: async (pagina) => {
    await pagina.locator('[data-slot="fila-de-inversion"]').first().click();
    await pagina.locator('[data-slot="editar-inversion"]').first().click();
    await pagina
      .getByRole('button', { name: /valorización/i })
      .first()
      .click();
  },
};

async function abrirSeccionDePreferencias(pagina, indice) {
  await pagina.locator('[data-slot="seccion-de-preferencias"]').nth(indice).click();
}

async function irASeccionDelPlan(pagina, indice) {
  const lateral = pagina.locator('[data-slot="seccion-plan"]');
  const segmentado = pagina.locator('app-planning-tableta fin-segmented button');
  const destino = (await lateral.count())
    ? lateral.nth(indice)
    : (await segmentado.count())
      ? segmentado.nth(indice)
      : null;
  if (!destino) return false;
  await destino.click();
  return true;
}

async function abrirMenuDeCabecera(pagina, nombre) {
  await pagina.locator('[data-slot="accion-de-cabecera"]').first().click();
  await pagina.getByRole('menuitem', { name: nombre }).first().click();
}

await mkdir(destino, { recursive: true });
const navegador = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const errores = [];
const desbordes = [];

function perfilDe(ruta, escena) {
  if (ruta.startsWith('login')) return 'anonimo';
  return PERFIL_POR_ESCENA[escena] ?? 'completo';
}

async function prepararContexto(contexto, perfil) {
  const funcionalidades = JSON.parse(await readFile(new URL('./fixtures/feature-flags.json', import.meta.url), 'utf8'));
  const completos = {
    permisos: [...new Set([...TODOS_LOS_PERMISOS, ...PERMISOS_DE_ADMIN])],
    funcionalidades: [...funcionalidades.filter((f) => f.key !== 'admin'), { key: 'admin', isEnabled: true }],
  };
  if (perfil === 'lector') {
    return simularApi(contexto, {
      ...completos,
      permisos: ['sesion.ver', 'dashboard.ver', 'movimientos.ver', 'cuentas.ver'],
    });
  }
  if (perfil === 'organizaciones') {
    return simularApi(contexto, { ...completos, organizaciones: ORGANIZACIONES, invitaciones: INVITACIONES });
  }
  await simularApi(contexto, completos);
  if (perfil === 'anonimo') {
    const sinSesion = (route) => route.fulfill({ status: 401, contentType: 'application/json', body: '{}' });
    await contexto.route('**/api/v1/bootstrap*', sinSesion);
    await contexto.route('**/api/v1/session', sinSesion);
  }
}

async function medirDesborde(pagina) {
  return pagina.evaluate(() => {
    const ancho = document.documentElement.clientWidth;
    const fuera = [];
    for (const el of document.querySelectorAll('body *')) {
      const caja = el.getBoundingClientRect();
      if (!caja.width || !caja.height) continue;
      if (caja.right > ancho + 1 || caja.left < -1) {
        let oculto = false;
        for (let padre = el.parentElement; padre && padre !== document.body; padre = padre.parentElement) {
          const estilo = getComputedStyle(padre);
          if (/(auto|scroll|hidden|clip)/.test(estilo.overflowX)) {
            oculto = true;
            break;
          }
          if (estilo.position === 'fixed') break;
        }
        if (oculto || getComputedStyle(el).position === 'fixed') continue;
        fuera.push(
          `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(/\s+/).slice(0, 3).join('.') : ''} ${Math.round(caja.left)}..${Math.round(caja.right)}`,
        );
      }
    }
    return {
      pagina: document.documentElement.scrollWidth > ancho + 1,
      fuera: fuera.slice(0, 8),
    };
  });
}

try {
  for (const tema of temas) {
    for (const [ancho, alto] of tamanos) {
      if (tema === 'sand' && !temaPropioSoloEn.has(String(ancho))) continue;
      const objetivos = [...rutas.map((ruta) => [ruta, null]), ...escenas];
      const perfiles = [...new Set(objetivos.map(([ruta, escena]) => perfilDe(ruta, escena)))];
      for (const perfil of perfiles) {
        const contexto = await navegador.newContext({
          locale: 'es-CO',
          viewport: { width: ancho, height: process.env.ALTO_FIJO ? Number(process.env.ALTO_FIJO) : alto },
          deviceScaleFactor: 1,
          hasTouch: true,
          reducedMotion: 'reduce',
          colorScheme: tema === 'dark' ? 'dark' : 'light',
        });
        await prepararContexto(contexto, perfil);
        const pagina = await contexto.newPage();
        pagina.setDefaultNavigationTimeout(60000);
        pagina.setDefaultTimeout(8000);
        pagina.on('pageerror', (error) => errores.push(error.message));
        for (const [ruta, escena] of objetivos.filter(([r, e]) => perfilDe(r, e) === perfil)) {
          await pagina.goto(`${base}/${ruta}`, { waitUntil: 'domcontentloaded' });
          await pagina.locator('[data-page], fin-sin-seccion, fin-no-encontrada, main').first().waitFor();
          if (tema === 'sand') await pagina.evaluate(() => (document.documentElement.dataset.theme = 'sand'));
          await pagina.waitForTimeout(900);
          if (escena) {
            try {
              await ESCENAS[escena](pagina);
              await pagina.waitForTimeout(1000);
            } catch (error) {
              console.log(`escena ${escena} falla: ${error.message.split('\n')[0]}`);
            }
          }
          const medida = await medirDesborde(pagina);
          const nombre = `${escena ? `${ruta.replace(/[/?=&]/g, '-')}-${escena}` : ruta.replace(/[/?=&]/g, '-')}-${ancho}x${alto}-${tema}.png`;
          await pagina.screenshot({
            path: `${destino}${nombre}`,
            fullPage: (!escena || escena.startsWith('pag-')) && !process.env.ALTO_FIJO,
          });
          const marca = medida.pagina || medida.fuera.length ? ' DESBORDA' : '';
          console.log(`${nombre}${marca}`);
          if (marca) desbordes.push({ nombre, ...medida });
          if (escena) await pagina.keyboard.press('Escape');
        }
        await contexto.close();
      }
    }
  }
} finally {
  await navegador.close();
}
for (const d of desbordes) console.log(`desborde ${d.nombre}: pagina=${d.pagina} ${d.fuera.join(' | ')}`);
if (errores.length) console.log('errores:', [...new Set(errores)].join(' | '));
