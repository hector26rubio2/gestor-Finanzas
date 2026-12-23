import { limitadoSin } from '../support/roles';
import { readFile } from 'node:fs/promises';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

for (const viewport of [
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 720 },
  { width: 2560, height: 1080 },
]) {
  test(`Crear informe a ${viewport.width} copia y ordena gráficas, conserva el borrador y descarga un PDF compuesto`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const hoy = new Date();
    const dosMeses = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - 2, 10)).toISOString().slice(0, 10);
    const unMes = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - 1, 10)).toISOString().slice(0, 10);
    const gastos = [dosMeses, unMes].map((date, i) => ({
      id: '67ca050f-cc0f-4e5a-9924-' + String(i + 1).padStart(12, '0'),
      date,
      kind: 2,
      effect: 2,
      flow: 2,
      amount: {
        original: { amount: '75000', currency: 'COP' },
        base: { amount: '75000', currency: 'COP' },
        rate: '1',
        rateAsOf: date,
      },
      links: {},
      linkNames: {},
      origin: 0,
      description: 'Gasto ficticio ' + i,
      createdAt: date + 'T12:00:00Z',
      reversalOf: null,
      reversedBy: null,
      purchaseApr: null,
    }));
    await page.route('**/api/v1/movements/search', (route) => {
      const rango = route.request().postDataJSON()?.filter?.range;
      const items = rango ? gastos.filter((g) => g.date >= rango.start && g.date <= rango.end) : gastos;
      return route.fulfill({ json: { items, page: 1, size: 100, total: items.length, totalPages: 1, hasNext: false } });
    });
    await ir(page, 'reports');
    await page.getByRole('tab', { name: 'Explorador', exact: true }).click();
    const originales = page.locator('[data-tipo-de-grafica]');
    await expect(originales).toHaveCount(6);
    const primera = originales.first();
    if (viewport.width <= 1024) {
      await primera.locator('[data-slot="opciones-de-tarjeta"]').click();
      await page.getByRole('menuitem', { name: 'Añadir al informe', exact: true }).click();
    } else {
      await primera.locator('[data-slot="explorador-pasar-al-informe"]').click();
    }
    await page.getByRole('tab', { name: 'Crear informe', exact: true }).click();
    const creador = page.locator('[data-slot="creador-de-informe"]');
    await expect(creador.locator('article[data-chart-id]')).toHaveCount(1);
    await creador.getByRole('textbox', { name: 'Título del informe' }).fill('Informe ficticio mensual');
    await creador.getByRole('button', { name: 'Agregar gráfica', exact: true }).click();
    const editor = page.getByRole('dialog');
    await editor.getByRole('radio', { name: 'Torta y dona' }).click();
    await editor.locator('input[name="titulo"]').fill('Gasto por categoría');
    await editor.getByRole('button', { name: 'Guardar', exact: true }).click();
    const graficas = creador.locator('article[data-chart-id]');
    await expect(graficas).toHaveCount(2);
    await creador.getByRole('button', { name: 'Subir: Gasto por categoría' }).click();
    await expect(graficas.first().getByRole('heading', { name: 'Gasto por categoría' })).toBeVisible();
    await expect(creador.locator('[data-slot="creador-tabla"]')).toContainText('Gasto ficticio 1');

    await page.getByRole('tab', { name: 'Explorador', exact: true }).click();
    await expect(originales).toHaveCount(6);
    await page.getByRole('tab', { name: 'Crear informe', exact: true }).click();
    await expect(graficas).toHaveCount(2);
    await expect(creador.getByRole('textbox', { name: 'Título del informe' })).toHaveValue('Informe ficticio mensual');
    await expect(graficas.first().locator('canvas, fin-chart svg').first()).toBeVisible();
    await expect(graficas.last().locator('canvas, fin-chart svg').first()).toBeVisible();
    const botonPdf = creador.getByRole('button', { name: 'Exportar PDF', exact: true });
    await expect(botonPdf).toBeEnabled();
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    const descarga = page.waitForEvent('download');
    await botonPdf.click();
    const pdf = await descarga;
    expect(pdf.suggestedFilename()).toMatch(/\.pdf$/);
    const bytes = await readFile((await pdf.path())!);
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    expect(bytes.toString('latin1')).toContain('/SMask');
    expect(bytes.toString('latin1')).toContain('/Width 1580');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect((bytes.toString('latin1').match(/\/Subtype \/Image/g) ?? []).length).toBeGreaterThanOrEqual(2);
    await creador.getByRole('checkbox', { name: 'Incluir tabla de movimientos' }).uncheck();
    await expect(creador.locator('[data-slot="creador-tabla"]')).toHaveCount(0);
  });
}
test('sin permiso exclusivo no abre Crear informe por enlace directo ni permite añadir al borrador', async ({
  apiComo,
  paginaComo,
}) => {
  const administrador = await apiComo('superadmin');
  const permiso = 'reportes.informes.crear';
  await limitadoSin(administrador, permiso);
  const limitado = await apiComo('limitado');
  const sesion = await limitado.exigir('GET', '/api/v1/session');
  expect(sesion.permissions).not.toContain(permiso);
  const page = await paginaComo('limitado');
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'reports?vista=builder');
  await expect(page.getByRole('tab', { name: 'Resumen', exact: true })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Crear informe', exact: true })).toHaveCount(0);
  await expect(page.locator('[data-slot="creador-de-informe"]')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Explorador', exact: true }).click();
  await expect(page.locator('[data-tipo-de-grafica]')).toHaveCount(6);
  await expect(page.locator('[data-slot="explorador-pasar-al-informe"]')).toHaveCount(0);
});
