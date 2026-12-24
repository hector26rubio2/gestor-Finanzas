import { readFile } from 'node:fs/promises';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Reportes Ultrawide abre el Inspector de un traslado histórico por teclado, sin registrar otro movimiento', async ({
  page,
}) => {
  const fecha = '2024-02-05';
  const id = 'e63805b3-8193-4db7-a242-5f0d0d177bb0';
  const descripcion = 'Traslado histórico sintético';
  const traslado = {
    id,
    date: fecha,
    kind: 10, // Salida de transferencia en el contrato de movimientos.
    effect: 0, // Económicamente neutro.
    flow: 2, // Salida de caja.
    amount: {
      original: { amount: '75', currency: 'COP' },
      base: { amount: '75', currency: 'COP' },
      rate: '1',
      rateAsOf: fecha,
    },
    links: {},
    linkNames: {},
    origin: 0,
    description: descripcion,
    createdAt: fecha + 'T12:00:00Z',
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
  };
  await page.route('**/api/v1/movements/search', (route) =>
    route.fulfill({ json: { items: [traslado], page: 1, size: 100, total: 1, totalPages: 1, hasNext: false } }),
  );
  await page.route('**/api/v1/movements/' + id, (route) => route.fulfill({ json: traslado }));
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'reports?meses=1&mes=2024-02');
  const ultra = page.locator('[data-slot="reportes-ultra"]');
  await ultra
    .locator('[data-slot="reportes-control-panel"]')
    .getByRole('button', { name: 'Calendario y calidad', exact: true })
    .click();

  const calendario = ultra.locator('[data-slot="calendario-de-picos"]');
  await calendario.locator('[data-fecha="' + fecha + '"]').click();
  await expect(calendario).toBeVisible();
  await expect(
    ultra.locator('[data-slot="calidad-y-detalle-dia"]').getByRole('heading', { name: 'Movimientos del día' }),
  ).toBeVisible();
  const accion = ultra.getByRole('button', { name: 'Ver movimiento: ' + descripcion, exact: true });
  await expect(accion).toBeVisible();
  await expect(accion).toHaveCSS('cursor', 'pointer');
  const escrituras: string[] = [];
  page.on('request', (request) => {
    if (
      request.url().includes('/api/v1/movements') &&
      !['GET', 'OPTIONS'].includes(request.method()) &&
      !request.url().endsWith('/search')
    ) {
      escrituras.push(request.method());
    }
  });
  await accion.focus();
  await accion.press('Enter');
  const ficha = page.locator('app-inspector-ficha-movimiento');
  await expect(ficha).toBeVisible();
  await expect(ficha.getByText(descripcion, { exact: true })).toBeVisible();
  expect(escrituras).toEqual([]);
});

test('Hallazgos muestra el gasto principal y abre sus movimientos sin cambiar de sección', async ({ page }) => {
  const fecha = '2024-02-12';
  const movimiento = {
    id: 'bb314804-7b36-498d-8e87-e0abb30cf006',
    date: fecha,
    kind: 2,
    effect: 2,
    flow: 2,
    amount: {
      original: { amount: '75300', currency: 'COP' },
      base: { amount: '75300', currency: 'COP' },
      rate: '1',
      rateAsOf: fecha,
    },
    links: { category: '67ca050f-cc0f-4e5a-9924-8863cc23a734' },
    linkNames: { category: { id: '67ca050f-cc0f-4e5a-9924-8863cc23a734', name: 'Mercado sintético' } },
    origin: 0,
    description: 'Compra de mercado de prueba',
    createdAt: fecha + 'T12:00:00Z',
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
  };
  await page.route('**/api/v1/movements/search', (route) =>
    route.fulfill({ json: { items: [movimiento], page: 1, size: 100, total: 1, totalPages: 1, hasNext: false } }),
  );
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'reports?meses=1&mes=2024-02');
  const ultra = page.locator('[data-slot="reportes-ultra"]');
  const hallazgos = ultra.locator('[data-slot="hallazgos-accionables"]');
  await expect(hallazgos.getByText('Mercado sintético')).toBeVisible();
  await expect(hallazgos.getByText(/75[.,]300/)).toBeVisible();
  await hallazgos.getByRole('button', { name: 'Ver movimientos' }).click();
  await expect(ultra.locator('[data-report-panel=resumen]')).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page
      .getByRole('dialog', { name: 'Detalle del periodo' })
      .getByRole('button', { name: 'Ver movimiento: Compra de mercado de prueba' }),
  ).toBeVisible();
});

test('Explorador Escritorio permite buscar y abrir el movimiento por teclado', async ({ page }) => {
  const fecha = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  const id = 'e63805b3-8193-4db7-a242-5f0d0d177bb0';
  const descripcion = 'Gasto histórico sintético';
  const gasto = {
    id,
    date: fecha,
    kind: 2,
    effect: 2,
    flow: 2,
    amount: {
      original: { amount: '75', currency: 'COP' },
      base: { amount: '75', currency: 'COP' },
      rate: '1',
      rateAsOf: fecha,
    },
    links: {},
    linkNames: {},
    origin: 0,
    description: descripcion,
    createdAt: fecha + 'T12:00:00Z',
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
  };
  await page.route('**/api/v1/movements/search', (route) =>
    route.fulfill({ json: { items: [gasto], page: 1, size: 100, total: 1, totalPages: 1, hasNext: false } }),
  );
  await page.route('**/api/v1/movements/' + id, (route) => route.fulfill({ json: gasto }));
  await page.setViewportSize({ width: 1280, height: 720 });
  await ir(page, 'reports');
  await page.getByRole('tab', { name: 'Explorador' }).click();
  const detalle = page.locator('[data-slot="explorador-detalle"]');
  const accion = detalle.locator('[data-slot="explorador-abrir-movimiento"]');
  const buscar = page.locator('[data-slot="explorador-busqueda"]');
  await expect(accion).toHaveCount(1);
  await buscar.fill('Sin coincidencias');
  await expect(accion).toHaveCount(0);
  await buscar.fill('hist');
  const png = page.locator('[data-slot="explorador-descargar-png"]').first();
  await expect(png).toBeVisible();
  await expect(page.locator('app-tarjetas-del-explorador canvas').first()).toBeVisible();
  const descargaPng = page.waitForEvent('download');
  await png.click();
  const imagen = await descargaPng;
  expect(imagen.suggestedFilename()).toMatch(/\.png$/i);
  const bytes = await readFile((await imagen.path())!);
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');

  await expect(accion).toHaveCount(1);
  const descargaCsv = page.waitForEvent('download');
  await detalle.getByRole('button', { name: 'Exportar CSV', exact: true }).click();
  const csv = await descargaCsv;
  const texto = await readFile((await csv.path())!, 'utf8');
  expect(texto).toContain(descripcion);
  expect(texto.trim().split(/\r?\n/)).toHaveLength(2);

  const descargaPdf = page.waitForEvent('download');
  await detalle.getByRole('button', { name: 'Exportar PDF', exact: true }).click();
  const pdf = await descargaPdf;
  expect(pdf.suggestedFilename()).toMatch(/^reportes-explorador-.*\.pdf$/);
  const informe = await readFile((await pdf.path())!);
  expect(informe.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect(informe.subarray(-20).toString('ascii')).toContain('%%EOF');

  await accion.focus();
  await accion.press('Enter');
  const ficha = page.locator('app-inspector-ficha-movimiento');
  await expect(ficha).toBeVisible();
  await expect(ficha.getByText(descripcion, { exact: true })).toBeVisible();
});
