import { expect, test } from '@playwright/test';
import { apiUrl, webUrl } from '../support/entorno';
import { iniciarApiComo, paginaComo } from '../support/roles';

test('Carga historica: archivo cifrado de 50.000 filas se pagina en Ultrawide sin confirmar', async ({ browser }) => {
  test.skip(
    process.env.E2E_CARGA_MAXIMA !== '1' || !/^finanzas_e2e_concil_\d+$/.test(process.env.E2E_DB_NAME ?? ''),
    'Solo en carril local descartable activado para volumen, con importacion habilitada para superadmin',
  );
  for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
  test.setTimeout(120_000);
  const api = await iniciarApiComo('superadmin');
  const sesion = await api.exigir<{ organization: { id: string } }>('GET', '/api/v1/session');
  await api.exigir('PUT', '/api/v1/superadmin/feature-flags/import', {
    organizationId: sesion.organization.id,
    userId: null,
    isEnabled: true,
  });
  const { page, cerrar } = await paginaComo(browser, 'superadmin');
  const lote = {
    schemaVersion: 1,
    people: Array.from({ length: 20_000 }, (_, i) => ({ ref: 'p' + i, name: 'E2E Persona ' + i })),
    categories: Array.from({ length: 20_000 }, (_, i) => ({
      ref: 'cat' + i,
      name: 'E2E Categoria ' + i,
      type: 'Expense',
    })),
    accounts: Array.from({ length: 10_000 }, (_, i) => ({
      ref: 'cta' + i,
      name: 'E2E Cuenta ' + i,
      kind: 'Cash',
      currency: 'COP',
    })),
  };
  const datos = Buffer.from(JSON.stringify(lote), 'utf8');
  expect(datos.length).toBeGreaterThan(1024 * 1024);
  expect(datos.length).toBeLessThan(10 * 1024 * 1024);
  let confirmaciones = 0;
  await page.route('**/api/v1/me/import**', (ruta) => {
    if (ruta.request().method() === 'POST' && new URL(ruta.request().url()).pathname === '/api/v1/me/import') {
      confirmaciones++;
      return ruta.abort();
    }
    return ruta.continue();
  });
  try {
    await page.setViewportSize({ width: 2560, height: 1080 });
    await page.goto('/import');
    await page.locator('[data-tour=carga-modo]').getByRole('button', { name: 'Subir archivo', exact: true }).click();
    await page.getByRole('button', { name: 'Lote JSON', exact: true }).click();
    const elegir = page.getByRole('button', { name: 'Elegir archivo', exact: true });
    await expect(elegir).toBeEnabled();
    const previa = page.waitForResponse(
      (r) => new URL(r.url()).pathname === '/api/v1/me/import/preview' && r.request().method() === 'POST',
      { timeout: 60_000 },
    );
    const [selector] = await Promise.all([page.waitForEvent('filechooser'), elegir.click()]);
    await selector.setFiles({
      name: 'volumen-ficticio.json',
      mimeType: 'application/json',
      buffer: datos,
    });
    const respuesta = await previa;
    expect(respuesta.status()).toBe(200);
    expect(respuesta.request().headers()['content-type']).toContain('application/vnd.finanzas.cifrado+json');
    await page.getByRole('button', { name: 'Tabla', exact: true }).click();
    await expect(page.locator('.tabla-relaciones tbody tr')).toHaveCount(100);
    await expect(page.getByRole('navigation', { name: /P.ginas de la tabla/ })).toContainText('1 de 500');
    expect(confirmaciones).toBe(0);
  } finally {
    await cerrar();
  }
});
