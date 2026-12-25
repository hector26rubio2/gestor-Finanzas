import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, expect } from '@playwright/test';

const ESPERA_DE_LA_BUSQUEDA_DE_ARRANQUE = 9_000;
const puerto = process.env.PWA_PUERTO ?? '4312';
const publicada = JSON.parse(readFileSync(new URL('../dist/browser/ngsw.json', import.meta.url), 'utf8'));
const servidor = spawn(process.execPath, [fileURLToPath(new URL('./servir-dist.mjs', import.meta.url))], {
  env: { ...process.env, PWA_PUERTO: puerto },
  stdio: ['ignore', 'pipe', 'inherit'],
  windowsHide: true,
});
let navegador;

const volverALaApp = (pagina) => pagina.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

async function dormirAMitadDeUnaBusqueda(pagina, publicacion) {
  const depurador = await pagina.context().newCDPSession(pagina);
  await depurador.send('ServiceWorker.enable');
  const busqueda = Promise.withResolvers();
  publicacion.responder = () => busqueda.resolve();
  await volverALaApp(pagina);
  await busqueda.promise;
  await depurador.send('ServiceWorker.stopAllWorkers');
}

async function comprobar(situacion, { reabrir = false, antesDePublicar = async () => undefined } = {}) {
  const contexto = await navegador.newContext();
  const pagina = await contexto.newPage();
  const aviso = pagina.getByTestId('aviso-version-nueva');
  const publicacion = { responder: (ruta) => ruta.continue() };
  await contexto.route('**/ngsw.json*', (ruta) => publicacion.responder(ruta));

  await pagina.goto(`http://localhost:${puerto}/`);
  await pagina.waitForFunction(() => navigator.serviceWorker.controller !== null);
  if (reabrir) await pagina.reload();
  await pagina.waitForTimeout(ESPERA_DE_LA_BUSQUEDA_DE_ARRANQUE);
  await expect(aviso, `${situacion}: sin publicar nada no hay aviso`).toHaveCount(0);
  await antesDePublicar(pagina, publicacion);

  publicacion.responder = (ruta) => ruta.fulfill({ json: { ...publicada, timestamp: publicada.timestamp + 1 } });
  await volverALaApp(pagina);
  await expect(aviso, `${situacion}: al volver a la app debe avisar de la versión publicada`).toBeVisible({
    timeout: 15_000,
  });

  await Promise.all([pagina.waitForEvent('load'), aviso.getByRole('button').click()]);
  await pagina.waitForTimeout(ESPERA_DE_LA_BUSQUEDA_DE_ARRANQUE);
  await expect(aviso, `${situacion}: después de actualizar no debe quedar otro aviso`).toHaveCount(0);
}

try {
  await once(servidor.stdout, 'data');
  navegador = await chromium.launch({ channel: 'chrome', headless: true });
  await Promise.all([
    comprobar('recién instalada'),
    comprobar('ya instalada', { reabrir: true }),
    comprobar('dormida a mitad de una búsqueda', { reabrir: true, antesDePublicar: dormirAMitadDeUnaBusqueda }),
  ]);
  console.log('PWA: la versión publicada con la app abierta se avisa al volver y se aplica.');
} finally {
  await navegador?.close();
  servidor.kill();
}
