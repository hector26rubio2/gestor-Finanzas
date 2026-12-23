import { apiUrl, webUrl } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { comprobarProhibido, configurarLimitado, iniciarApiComo, paginaComo } from '../support/roles';
import { hoy } from '../support/tablero';
import { atajo, dialogo, ir } from '../support/ui';

function soloLocal() {
  expect(process.env.E2E_DB_NAME).toMatch(/^finanzas_e2e_cert_mov_tableta_\d+$/);
  for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
}

for (const [width, height, zona] of [
  [768, 1024, 'vertical'],
  [1024, 768, 'horizontal'],
] as const) {
  test.describe('Permisos de Movimientos en Tableta ' + zona, () => {
    test('la cuenta lectora puede abrir la vista pero no crear movimientos', async ({ browser, apiComo, semilla }) => {
      soloLocal();
      const admin = await apiComo('superadmin');
      await configurarLimitado(admin, ['dashboard.ver', 'movimientos.ver', 'cuentas.ver']);
      const sesionLimitada = await iniciarApiComo('limitado');
      const permisos = (await sesionLimitada.exigir('GET', '/api/v1/session')).permissions;
      expect(permisos).toContain('movimientos.ver');
      expect(permisos).not.toContain('movimientos.crear');
      const { page, cerrar } = await paginaComo(browser, 'limitado');
      try {
        await page.setViewportSize({ width, height });
        await ir(page, 'movements');
        await expect(page.locator('[data-slot=movimientos-' + zona + ']')).toBeVisible();
        await expect(page.getByRole('button', { name: /Nuevo movimiento/ })).toHaveCount(0);
        await atajo(page, 'n', 'g');
        await expect(dialogo(page)).toHaveCount(0);
        await comprobarProhibido(sesionLimitada, 'POST', '/api/v1/movements', {
          date: hoy(),
          kind: 2,
          effect: 2,
          flow: 2,
          description: 'Prueba ficticia de solo lectura ' + zona,
          amount: { amount: '1000', currency: 'COP' },
          links: { account: semilla.cuentas.ahorros, category: semilla.catalogos.mercado },
          idempotencyKey: 'e2e-cert-mov-solo-lectura-' + zona,
        });
      } finally {
        await cerrar();
      }
    });

    test('sin permiso de lectura no muestra Movimientos ni al abrir su URL directamente', async ({
      browser,
      apiComo,
    }) => {
      soloLocal();
      await configurarLimitado(await apiComo('superadmin'), ['dashboard.ver', 'cuentas.ver']);
      const sesionLimitada = await iniciarApiComo('limitado');
      expect((await sesionLimitada.exigir('GET', '/api/v1/session')).permissions).not.toContain('movimientos.ver');
      const { page, cerrar } = await paginaComo(browser, 'limitado');
      try {
        await page.setViewportSize({ width, height });
        await page.goto('/movements');
        await expect.poll(() => new URL(page.url()).pathname).not.toBe('/movements');
        await expect(page.locator('[data-slot=movimientos-' + zona + ']')).toHaveCount(0);
        await expect(page.getByRole('link', { name: 'Movimientos', exact: true })).toHaveCount(0);
      } finally {
        await cerrar();
      }
    });
  });
}
