import { expect, test } from '@playwright/test';
import { apiUrl, webUrl } from '../support/entorno';
import { iniciarApiComo, paginaComo } from '../support/roles';

test('conserva la sesión abierta al cambiar la organización y el rol', async ({ browser }) => {
  test.skip(!/^finanzas_e2e_admin_\d+$/.test(process.env.E2E_DB_NAME ?? ''), 'Solo en una base sintética exclusiva');
  for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');

  const admin = await iniciarApiComo('superadmin');
  const miembro = await iniciarApiComo('limitado');
  const inicial = await miembro.exigir<{ organization: { id: string }; user: { id: string } }>(
    'GET',
    '/api/v1/session',
  );
  const destino = await admin.exigir<{ id: string }>('POST', '/api/v1/superadmin/organizations', {
    name: 'Destino sintético E2E',
    baseCurrency: 'COP',
  });
  const rol = await admin.exigir<{ id: string }>('POST', '/api/v1/superadmin/roles', {
    organizationId: destino.id,
    name: 'Navegación de prueba',
    description: 'Rol de destino para una sesión abierta',
    capabilities: [],
    permissions: ['dashboard.ver', 'movimientos.ver'],
  });
  const { page, cerrar } = await paginaComo(browser, 'limitado');
  try {
    const canal = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/v1/events' && r.ok());
    await page.goto('/dashboard');
    await canal;
    await expect(page.locator('main')).toBeVisible();
    await expect(page).toHaveURL(/\/dashboard/);

    await admin.exigir('PUT', '/api/v1/superadmin/users/' + inicial.user.id + '/organization', {
      organizationId: destino.id,
      roleId: rol.id,
    });
    await expect(page.locator('[data-slot=profile-trigger]')).toContainText('Destino sintético E2E', {
      timeout: 15000,
    });
    await expect(page.locator('[data-slot=profile-trigger]')).toContainText('Limitado E2E');
    await expect(page).toHaveURL(/\/dashboard/);

    const movimientosDestino = page.waitForResponse(
      (r) =>
        ['/api/v1/movements', '/api/v1/movements/search'].includes(new URL(r.url()).pathname) &&
        r.ok() &&
        r.request().headers()['x-organization-id'] === destino.id,
      { timeout: 15000 },
    );
    await page.locator('a[href="/movements"]:visible').first().click();
    await movimientosDestino;
    await expect(page).toHaveURL(/\/movements/);
  } finally {
    await cerrar();
  }
});
