import { expect, test } from '@playwright/test';
import { apiUrl, webUrl, identificadorDeCorrida, estadoPropietario } from '../support/entorno';
import { apiComo } from '../support/roles';
import { nombres } from '../support/semilla';

test('sincronización offline real: autorización granular, cifrado y respuesta perdida sin duplicar', async ({
  browser,
}) => {
  test.skip(
    !/^finanzas_e2e_offline_seguro_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
      !process.env.E2E_SIN_SERVIDOR_WEB ||
      [apiUrl, webUrl].some((url) => new URL(url).hostname !== 'localhost') ||
      new URL(apiUrl).port === '5198',
    'Solo carril PostgreSQL/Chrome aislado y build estático',
  );
  test.setTimeout(120000);
  const admin = await apiComo('superadmin');
  const sesion = await admin.exigir<{ user: { id: string }; organization: { id: string } }>('GET', '/api/v1/session');
  const org = sesion.organization.id;
  const uid = sesion.user.id;
  const flags = async () =>
    (await admin.exigir<{ key: string; isEnabled: boolean }[]>('GET', '/api/v1/feature-flags')).find(
      (f) => f.key === 'offline.sync',
    )?.isEnabled;
  const activar = (isEnabled: boolean, organizationId: string | null, userId: string | null = null) =>
    admin.exigir('PUT', '/api/v1/superadmin/feature-flags/offline.sync', { isEnabled, organizationId, userId });
  expect(await flags()).toBe(false); // seguro por defecto
  await activar(true, null);
  expect(await flags()).toBe(false); // global NO habilita organizaciones implícitamente
  await activar(true, org, uid);
  expect(await flags()).toBe(false); // usuario tampoco puede saltar el opt-in de organización
  await activar(true, org);
  expect(await flags()).toBe(true);
  await activar(false, org, uid);
  expect(await flags()).toBe(false);
  await activar(true, org, uid);

  const contexto = await browser.newContext({
    storageState: estadoPropietario,
    viewport: { width: 1440, height: 900 },
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
  });
  try {
    await contexto.addInitScript(() => localStorage.setItem('finanzas.tutorial.al-entrar', 'false'));
    const page = await contexto.newPage();
    const errores: string[] = [];
    page.on('pageerror', (e) => errores.push(e.message));
    const cuenta = (await admin.exigir<{ id: string; name: string }[]>('GET', '/api/v1/accounts')).find(
      (a) => a.name === nombres.ahorros,
    )!;
    expect(cuenta).toBeDefined();
    const nombre = 'E2E ingreso/gasto offline ' + identificadorDeCorrida;
    const saldo = async () =>
      Number(
        (
          await admin.exigir<{ balances: { accounts: { account: { id: string }; balance: { amount: string } }[] } }>(
            'GET',
            '/api/v1/bootstrap',
          )
        ).balances.accounts.find((s) => s.account.id === cuenta.id)!.balance.amount,
      );
    const inicial = await saldo();
    let intentos = 0;
    let perdioRespuesta = false;
    await contexto.route('**/api/v1/movements/sync', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      intentos++;
      if (!perdioRespuesta) {
        const response = await route.fetch();
        expect(response.status()).toBe(201);
        perdioRespuesta = true;
        await route.abort('failed'); // servidor comprometió, navegador pierde respuesta
      } else await route.continue();
    });
    await page.goto(webUrl + '/settings?section=privacy', { waitUntil: 'domcontentloaded' });
    const ajustes = page.getByTestId('offline-settings');
    await expect(ajustes).toBeVisible({ timeout: 30000 });
    const frase = 'Frase sintética offline, no contraseña de cuenta 2026';
    await page.locator('#offline-secret').fill(frase);
    await page.locator('#offline-confirm').fill(frase);
    await page.getByTestId('offline-drafts-optin').check();
    await page.getByRole('button', { name: 'Guardar copia cifrada', exact: true }).click();
    await expect(page.getByText('Bóveda de borradores preparada.')).toBeVisible({ timeout: 60000 });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await contexto.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    const vista = page.getByTestId('consulta-offline');
    await expect(vista).toBeVisible();
    await page.locator('#offline-unlock').fill(frase);
    await vista.getByRole('button', { name: 'Desbloquear copia' }).click();
    const panel = page.getByTestId('offline-drafts');
    await expect(panel).toBeVisible();
    await panel.locator('select').nth(1).selectOption(cuenta.id);
    await panel.locator('input[type=text]').nth(0).fill('1000');
    await panel.locator('input[type=text]').nth(1).fill(nombre);
    await page.getByTestId('offline-draft-save').click();
    const fila = panel.getByTestId('offline-draft-row').filter({ hasText: nombre });
    await expect(fila).toContainText('Pendiente');
    expect(intentos).toBe(0);
    expect(await saldo()).toBe(inicial);
    const cifrado = await page.evaluate(
      async ({ nombre, frase }) => {
        const records = await new Promise<{ datos: ArrayBuffer }[]>((resolve, reject) => {
          const open = indexedDB.open('finanzas-borradores-offline-v1', 1);
          open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction('borradores', 'readonly');
            const req = tx.objectStore('borradores').getAll();
            tx.oncomplete = () => {
              db.close();
              resolve(req.result);
            };
            tx.onerror = () => reject(tx.error);
          };
          open.onerror = () => reject(open.error);
        });
        return (
          records.length === 1 &&
          records[0].datos instanceof ArrayBuffer &&
          !JSON.stringify(records).includes(nombre) &&
          !JSON.stringify(records).includes(frase) &&
          !new TextDecoder().decode(records[0].datos).includes(nombre)
        );
      },
      { nombre, frase },
    );
    expect(cifrado).toBe(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(vista).toBeVisible();
    await page.locator('#offline-unlock').fill(frase);
    await vista.getByRole('button', { name: 'Desbloquear copia' }).click();
    await expect(fila).toContainText('Pendiente');
    await contexto.setOffline(false);
    await expect(vista).toHaveCount(0, { timeout: 30000 });
    await page.goto(webUrl + '/settings?section=privacy', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('offline-drafts-online')).toBeVisible({ timeout: 30000 });
    await page.locator('#offline-drafts-unlock').fill(frase);
    await page.getByTestId('offline-drafts-review').click();
    await expect(fila).toContainText('Pendiente');
    await expect(page.getByTestId('offline-draft-sync')).toHaveCount(0);
    await page.getByTestId('offline-drafts-authorize').click();
    expect(intentos).toBe(0);
    await fila.getByTestId('offline-draft-sync').click();
    await expect.poll(() => intentos).toBe(1);
    await expect(fila).toContainText('Pendiente', { timeout: 30000 });
    expect(await saldo()).toBe(inicial - 1000);
    await fila.getByTestId('offline-draft-sync').click();
    await expect(fila).toContainText('Confirmado', { timeout: 30000 });
    expect(intentos).toBe(2);
    expect(await saldo()).toBe(inicial - 1000);
    const movimientos = await admin.exigir<{ items: { description: string }[] }>('POST', '/api/v1/movements/search', {
      page: { page: 1, size: 20 },
      filter: { text: nombre },
    });
    expect(movimientos.items.filter((m) => m.description === nombre)).toHaveLength(1);
    await activar(false, org, uid);
    await expect(page.getByTestId('offline-drafts-online')).toHaveCount(0, { timeout: 30000 });
    expect(await flags()).toBe(false);
    expect(errores).toEqual([]);
  } finally {
    await contexto.close();
    await activar(false, org, uid);
    await activar(false, org);
    await activar(false, null);
  }
});
