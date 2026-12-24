import { expect, test } from '../support/fixtures';
import { apiUrl, carril } from '../support/entorno';
import { hoy } from '../support/tablero';
import { desplegarCompromisos, ir } from '../support/ui';

test('Una deuda por vencer abre la ficha de persona encima de Movimientos', async ({ page, apiComo, semilla }) => {
  expect(new URL(apiUrl).hostname).toBe('localhost');
  expect(carril.dbName).toMatch(/^finanzas_e2e/);
  const api = await apiComo('superadmin');
  const persona = 'Persona sintética del pendiente de deuda';
  const creada = await api.exigir<{ id: string }>('POST', '/api/v1/people', { displayName: persona });
  const descripcion = 'Cuota ficticia que vence pronto';
  const manana = new Date(new Date(hoy() + 'T00:00:00Z').valueOf() + 86400000).toISOString().slice(0, 10);
  const origen = new Date(manana + 'T00:00:00Z');
  origen.setUTCMonth(origen.getUTCMonth() - 1);
  const prestamo = await api.exigir<{ terms: { termMonths: number } }>('POST', '/api/v1/loans', {
    date: origen.toISOString().slice(0, 10),
    direction: 2,
    counterparty: creada.id,
    amount: { amount: '52000', currency: 'COP' },
    account: semilla.cuentas.ahorros,
    product: 1,
    monthlyRate: 1,
    termMonths: 3,
    description: descripcion,
    idempotencyKey: 'e2e-pendiente-deuda-157',
  });
  expect(prestamo.terms.termMonths).toBe(3);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [
    [768, 1024],
    [1024, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    await ir(page, 'movements');
    const deuda = page
      .locator('[data-slot=movimientos-compromisos]')
      .getByRole('button', { name: new RegExp(descripcion) })
      .first();
    await desplegarCompromisos(page);
    await expect(deuda).toBeVisible();
    const buscar = page.locator('main input[type=search], main input[placeholder*="Buscar"]').first();
    await buscar.fill('a');
    await deuda.scrollIntoViewIfNeeded();
    const ruta = page.url();
    await deuda.click();
    const panel = page
      .locator('[data-superficie=inspector]')
      .filter({ has: page.locator('app-inspector-ficha-persona') });
    await expect(panel).toBeVisible();
    await expect(panel).toContainText(persona);
    await expect(page).toHaveURL(ruta);
    const rect = (await panel.boundingBox())!;
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width).toBeLessThanOrEqual(width + 1);
    await panel
      .getByRole('button', { name: /Cerrar/ })
      .first()
      .click();
    await expect(panel).toHaveCount(0);
    await expect(page).toHaveURL(ruta);
    await expect(buscar).toHaveValue('a');
  }
});
