import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { simularApi } from './api-simulada.mjs';
import { ErrorDeUso, parsearArgumentos } from './flujo/argumentos.mjs';
import { arranqueCompleto } from './flujo/arranque.mjs';
import { cuerpoCreado } from './flujo/creados.mjs';
import {
  armarResumen,
  codigoDeSalida,
  cuerpoLegible,
  esEscritura,
  mensajeDeFallo,
  respuestaDeEscritura,
} from './flujo/resumen.mjs';
import { parsearFlujo } from './flujo/validacion.mjs';

const baseUrl = (process.env.UI_TEST_URL ?? 'http://127.0.0.1:4300').replace(/\/$/, '');
const ESPERA_DE_PASO = 10_000;
const ESPERA_DE_CARGA = 30_000;
const ESPERA_DEL_SERVIDOR = 180_000;
const REPOSO = 600;
const DIALOGO = '[role=dialog], [data-superficie=dialogo], [data-superficie=hoja]';
const PAGINA_LISTA = '[data-page], fin-sin-seccion, main#contenido-principal';
const DISPARADOR = '[data-slot=select-trigger]';

let servidor;

const avisar = (mensaje) => process.stderr.write(`${mensaje}\n`);
const dormir = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function servidorListo() {
  try {
    return (await fetch(`${baseUrl}/login`, { signal: AbortSignal.timeout(5000) })).ok;
  } catch {
    return false;
  }
}

async function asegurarServidor() {
  if (await servidorListo()) return avisar(`Reutilizando el servidor de ${baseUrl}`);
  const puerto = new URL(baseUrl).port || '4300';
  avisar(`Levantando Angular en ${baseUrl}`);
  const orden = puerto === '4300' ? 'pnpm start' : `pnpm exec ng serve --port ${Number(puerto)}`;
  servidor = spawn(orden, {
    env: { NG_BUILD_PARALLEL_TS: '0', ...process.env },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
    shell: true,
    detached: process.platform !== 'win32',
  });
  let salida = '';
  const acumular = (trozo) => (salida = `${salida}${trozo}`.slice(-4000));
  servidor.stdout.on('data', acumular);
  servidor.stderr.on('data', acumular);
  const limite = Date.now() + ESPERA_DEL_SERVIDOR;
  while (Date.now() < limite) {
    if (servidor.exitCode !== null) break;
    if (await servidorListo()) return;
    await dormir(500);
  }
  avisar(salida);
  throw new Error(`El servidor de ${baseUrl} no estuvo listo`);
}

function detenerServidor() {
  if (!servidor?.pid || servidor.exitCode !== null) return;
  if (process.platform === 'win32')
    spawnSync('taskkill', ['/pid', String(servidor.pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' });
  else
    try {
      process.kill(-servidor.pid, 'SIGTERM');
    } catch {
      servidor.kill('SIGTERM');
    }
  servidor = undefined;
}

function ejecutableDelNavegador() {
  return [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
  ].find((candidato) => candidato && existsSync(candidato));
}

async function completarCatalogos(context) {
  const arranque = await arranqueCompleto();
  await context.route('**/api/v1/bootstrap*', (route) => route.fulfill({ json: arranque }));
}

async function simularEscrituras(context, respuestas, peticiones) {
  await context.route('**/api/v1/auth/csrf', (route) => route.fulfill({ json: { token: 'simulado' } }));
  await context.route('**/api/v1/**', (route) => {
    const peticion = route.request();
    const metodo = peticion.method();
    const ruta = new URL(peticion.url()).pathname;
    const indicada = respuestas[`${metodo} ${ruta}`];
    const escritura = esEscritura(metodo, ruta);
    if (!escritura && !indicada) return route.fallback();
    const creado = cuerpoCreado(metodo, ruta, peticion.postData(), randomUUID());
    const { status, body } = respuestaDeEscritura(indicada, creado);
    if (escritura) peticiones.push({ metodo, ruta, cuerpo: cuerpoLegible(peticion.postData()), estado: status });
    return route.fulfill(body === undefined ? { status, body: '' } : { status, json: body });
  });
}

async function ambito(page) {
  const dialogos = page.locator(DIALOGO).filter({ visible: true });
  return (await dialogos.count()) ? dialogos.last() : page.locator('main').first();
}

async function ubicar(page, descripcion, buscar) {
  const limite = Date.now() + ESPERA_DE_PASO;
  while (Date.now() < limite) {
    const encontrado = await buscar(await ambito(page));
    if (encontrado) return encontrado;
    await dormir(100);
  }
  throw new Error(`No se encontro ${descripcion} en ${ESPERA_DE_PASO / 1000}s`);
}

async function primeroVisible(...candidatos) {
  for (const candidato of candidatos) {
    const visible = candidato.filter({ visible: true }).first();
    if (await visible.count()) return visible;
  }
  return null;
}

async function asentar(page) {
  await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => undefined);
  await page.waitForTimeout(REPOSO);
}

async function pulsarAtajo(page, teclas) {
  if (!(await page.locator(DIALOGO).filter({ visible: true }).count()))
    await page
      .locator('main')
      .first()
      .click({ position: { x: 3, y: 3 } });
  for (const tecla of teclas) await page.keyboard.press(tecla);
  await asentar(page);
}

async function llenar(page, campos) {
  for (const [clave, valor] of Object.entries(campos)) {
    const nombre = JSON.stringify(clave);
    const campo = await ubicar(page, `el campo «${clave}»`, (zona) =>
      primeroVisible(zona.locator(`input[name=${nombre}], textarea[name=${nombre}]`), zona.getByLabel(clave)),
    );
    await campo.fill(String(valor));
    await campo.blur();
  }
}

async function exigirVisible(elemento, mensaje) {
  try {
    await elemento.waitFor({ state: 'visible' });
  } catch {
    throw new Error(mensaje);
  }
}

async function elegirOpcion(page, etiqueta, opcion) {
  const disparador = await ubicar(page, `la lista «${etiqueta}»`, (zona) =>
    primeroVisible(zona.locator(`${DISPARADOR}[aria-label^=${JSON.stringify(etiqueta)}]`)),
  );
  await disparador.click();
  const opciones = page.locator('[role=option]');
  const objetivo = opcion ? opciones.filter({ hasText: opcion }) : opciones.filter({ hasNotText: /^\s*Selecciona/ });
  await exigirVisible(objetivo.first(), `La lista «${etiqueta}» no ofrece ${opcion ? `«${opcion}»` : 'opciones'}`);
  await objetivo.first().click();
  await opciones.first().waitFor({ state: 'hidden' });
}

async function elegirPendientes(page) {
  await ubicar(page, 'una lista desplegable', (zona) => primeroVisible(zona.locator(DISPARADOR)));
  for (let vuelta = 0; vuelta < 6; vuelta += 1) {
    const zona = await ambito(page);
    const pendientes = await zona.locator(DISPARADOR).evaluateAll((disparadores) =>
      disparadores
        .filter((d) => d.offsetParent !== null)
        .map((d) => d.getAttribute('aria-label') ?? '')
        .filter((etiqueta) => /:\s*(Selecciona\w*)?\s*$/i.test(etiqueta)),
    );
    if (!pendientes.length) return;
    await elegirOpcion(page, pendientes[0].replace(/:.*$/, ':'));
  }
}

async function pulsarBoton(page, nombre) {
  const boton = await ubicar(page, `el boton «${nombre}»`, async (zona) => {
    const hayDialogo = await page.locator(DIALOGO).filter({ visible: true }).count();
    const raiz = hayDialogo ? zona : page;
    return primeroVisible(
      raiz.getByRole('button', { name: nombre, exact: true }),
      raiz.getByRole('button', { name: nombre }),
    );
  });
  await boton.click();
  await asentar(page);
}

async function enviar(page) {
  const boton = await ubicar(page, 'el boton de envio de un dialogo abierto', () =>
    primeroVisible(page.locator(DIALOGO).filter({ visible: true }).last().locator('button[type=submit]')),
  );
  await boton.click();
  await asentar(page);
}

const EJECUTORES = {
  atajo: pulsarAtajo,
  llenar,
  elegir: async (page, selecciones) => {
    for (const [etiqueta, opcion] of Object.entries(selecciones)) await elegirOpcion(page, etiqueta, opcion);
  },
  elegirPendientes,
  clic: pulsarBoton,
  enviar,
  esperar: (page, texto) =>
    exigirVisible(page.getByText(texto).filter({ visible: true }).first(), `No aparecio el texto «${texto}»`),
};

async function cargar(page, ruta) {
  await page.goto(`${baseUrl}/${ruta.replace(/^\//, '')}`, {
    waitUntil: 'domcontentloaded',
    timeout: ESPERA_DE_CARGA,
  });
  await page.locator(PAGINA_LISTA).first().waitFor({ state: 'visible', timeout: ESPERA_DE_CARGA });
  await asentar(page);
}

async function recorrer(page, flujo) {
  let paso = -1;
  try {
    await cargar(page, flujo.ruta);
    for (const [indice, accion] of flujo.pasos.entries()) {
      paso = indice;
      const [[nombre, valor]] = Object.entries(accion);
      avisar(`Paso ${indice}: ${nombre}`);
      await EJECUTORES[nombre](page, valor);
    }
    await asentar(page);
    return null;
  } catch (error) {
    return { paso, mensaje: mensajeDeFallo(error) };
  }
}

async function leerValidaciones(page) {
  return page
    .locator('[role=alert], [data-slot=field-error], [data-sonner-toast][data-type=error]')
    .filter({ visible: true })
    .allInnerTexts();
}

async function leerCampos(page) {
  const zona = await ambito(page);
  if (!(await zona.count())) return [];
  return zona.locator(`input, textarea, select, ${DISPARADOR}`).evaluateAll((elementos) =>
    elementos
      .filter(
        (e) =>
          e.offsetParent !== null &&
          (e.matches('[data-slot=select-trigger]') || !['hidden', 'file', 'submit', 'button'].includes(e.type)),
      )
      .map((e) => {
        const accesible = e.getAttribute('aria-label') ?? '';
        if (e.matches('[data-slot=select-trigger]')) {
          const [etiqueta, ...resto] = accesible.split(':');
          return { etiqueta, valor: resto.length ? resto.join(':') : e.textContent };
        }
        const rotulo =
          e.closest('[data-slot=field]')?.querySelector('[data-slot=field-label]')?.textContent ||
          accesible ||
          e.labels?.[0]?.textContent ||
          e.name ||
          e.placeholder;
        const marcable = e.type === 'checkbox' || e.type === 'radio';
        return {
          etiqueta: rotulo ?? '',
          valor: marcable ? (e.checked ? 'si' : 'no') : e.value,
          secreto: e.type === 'password',
        };
      }),
  );
}

async function verificar(flujo) {
  await asegurarServidor();
  const executablePath = ejecutableDelNavegador();
  if (!executablePath) throw new Error('No se encontro Chrome ni Edge. Defina PLAYWRIGHT_CHROMIUM_EXECUTABLE.');
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  try {
    const context = await browser.newContext({
      viewport: { width: flujo.ancho ?? 1440, height: 900 },
      locale: 'es-CO',
      serviceWorkers: 'block',
    });
    context.setDefaultTimeout(ESPERA_DE_PASO);
    const peticiones = [];
    const consola = [];
    await simularApi(context);
    await completarCatalogos(context);
    await simularEscrituras(context, flujo.respuestas ?? {}, peticiones);
    const page = await context.newPage();
    page.on('console', (mensaje) => mensaje.type() === 'error' && consola.push(mensaje.text()));
    page.on('pageerror', (error) => consola.push(error.message));
    const fallo = await recorrer(page, flujo);
    return armarResumen({
      fallo,
      consola,
      peticiones,
      validaciones: await leerValidaciones(page),
      dialogoAbierto: (await page.locator(DIALOGO).filter({ visible: true }).count()) > 0,
      campos: await leerCampos(page),
    });
  } finally {
    await browser.close();
  }
}

function leerFlujo(argumentos) {
  const { archivo, texto } = parsearArgumentos(argumentos);
  if (texto !== undefined) return parsearFlujo(texto);
  if (!existsSync(archivo)) throw new ErrorDeUso(`No existe el archivo de flujo ${archivo}`);
  return parsearFlujo(readFileSync(archivo, 'utf8'));
}

const resumenSinRecorrido = (error) =>
  armarResumen({
    fallo: { paso: -1, mensaje: mensajeDeFallo(error) },
    consola: [],
    peticiones: [],
    validaciones: [],
    dialogoAbierto: false,
    campos: [],
  });

function publicar(resumen, codigo) {
  process.stdout.write(`${JSON.stringify(resumen)}\n`);
  process.exitCode = codigo;
}

async function main() {
  try {
    const resumen = await verificar(leerFlujo(process.argv.slice(2)));
    publicar(resumen, codigoDeSalida(resumen));
  } catch (error) {
    avisar(error.message);
    publicar(resumenSinRecorrido(error), error instanceof ErrorDeUso ? 2 : 1);
  } finally {
    detenerServidor();
  }
}

for (const senal of ['SIGINT', 'SIGTERM'])
  process.once(senal, () => {
    detenerServidor();
    process.exit(1);
  });

main();
