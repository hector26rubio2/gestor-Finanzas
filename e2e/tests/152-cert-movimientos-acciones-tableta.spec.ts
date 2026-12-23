import { readFile } from 'node:fs/promises';
import { apiUrl, webUrl } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { hoy } from '../support/tablero';
import { buscarMovimientos, ir } from '../support/ui';

function soloLocal() {
  expect(process.env.E2E_DB_NAME).toMatch(/^finanzas_e2e_cert_mov_tableta_\d+$/);
  for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
}
for (const [width, height, zona] of [
  [768, 1024, 'vertical'],
  [1024, 768, 'horizontal'],
] as const) {
  test.describe('Acciones de Movimientos en Tableta ' + zona, () => {
    test.use({ viewport: { width, height }, hasTouch: true });
    test('exporta solo lo filtrado y permite reversar con persistencia', async ({
      page,
      apiComo,
      semilla,
      vigilancia,
    }) => {
      soloLocal();
      const api = await apiComo('superadmin');
      const incluido = 'Ficticio exportable ' + zona;
      const excluido = 'Ficticio excluido ' + zona;
      for (const [index, description] of [incluido, excluido].entries()) {
        await api.exigir('POST', '/api/v1/movements', {
          date: hoy(),
          kind: 2,
          effect: 2,
          flow: 2,
          description,
          amount: { amount: '6500', currency: 'COP' },
          links: { account: semilla.cuentas.ahorros, category: semilla.catalogos.mercado },
          idempotencyKey: 'e2e-cert-tablet-acciones-' + zona + '-' + index,
        });
      }
      await ir(page, 'movements?periodo=' + hoy().slice(0, 7));
      const disposicion = page.locator('[data-slot=movimientos-' + zona + ']');
      const buscar = page.locator('main input[type=search], main input[placeholder*="Buscar"]').first();
      await expect(buscar).toBeVisible();
      await buscar.fill(incluido);
      await buscar.press('Enter');
      const filas = disposicion.locator('tr:has([data-slot=abrir-fila-movimiento-tableta])');
      await expect(filas.filter({ hasText: incluido })).toHaveCount(1);
      await expect(filas.filter({ hasText: excluido })).toHaveCount(0);

      const exportar = page
        .getByRole('button', { name: /Exportar CSV/i })
        .or(page.getByRole('menuitem', { name: /Exportar CSV/i }))
        .first();
      if (!(await exportar.isVisible())) await page.getByRole('button', { name: 'Más acciones' }).first().tap();
      await expect(exportar).toBeVisible();
      const descarga = page.waitForEvent('download');
      await exportar.tap();
      const archivo = await descarga;
      expect(archivo.suggestedFilename()).toMatch(/\.csv$/i);
      const ruta = await archivo.path();
      expect(ruta).toBeTruthy();
      const csv = await readFile(ruta!, 'utf8');
      expect(csv).toContain(incluido);
      expect(csv).not.toContain(excluido);

      await filas.filter({ hasText: incluido }).first().tap();
      const detalle = disposicion.locator('app-movimientos-detalle:visible');
      const reversar = detalle.getByRole('button', { name: 'Reversar', exact: true });
      await expect(reversar).toBeVisible();
      await reversar.tap();
      const marca = vigilancia.marca();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Reversar movimiento' }).tap();
      await expect.poll(() => vigilancia.exitosasDesde(marca, /POST .*reversal/).length).toBe(1);
      await page.reload();
      await expect.poll(async () => (await buscarMovimientos(page, incluido)).some((m) => m.reversedBy)).toBe(true);
    });
  });
}
