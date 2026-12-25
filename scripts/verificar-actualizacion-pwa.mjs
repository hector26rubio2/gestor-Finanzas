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
try {
  await once(servidor.stdout, 'data');
  navegador = await chromium.launch({ channel: 'chrome', headless: true });
  const contexto = await navegador.newContext();
  const pagina = await contexto.newPage();
  const aviso = pagina.getByTestId('aviso-version-nueva');

  await pagina.goto(`http://localhost:${puerto}/`);
  await pagina.waitForFunction(() => navigator.serviceWorker.getRegistration().then((r) => Boolean(r?.active)));
  await pagina.reload();
  await pagina.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await pagina.waitForTimeout(ESPERA_DE_LA_BUSQUEDA_DE_ARRANQUE);
  await expect(aviso).toHaveCount(0);

  await contexto.route('**/ngsw.json*', (ruta) =>
    ruta.fulfill({ json: { ...publicada, timestamp: publicada.timestamp + 1 } }),
  );
  await pagina.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(aviso, 'al volver a la app debe avisar de la versión publicada').toBeVisible({ timeout: 15_000 });

  await Promise.all([pagina.waitForEvent('load'), aviso.getByRole('button').click()]);
  await pagina.waitForTimeout(ESPERA_DE_LA_BUSQUEDA_DE_ARRANQUE);
  await expect(aviso, 'después de actualizar no debe quedar otro aviso').toHaveCount(0);
  console.log('PWA: la versión publicada con la app abierta se avisa al volver y se aplica.');
} finally {
  await navegador?.close();
  servidor.kill();
}
