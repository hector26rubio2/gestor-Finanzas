import { apiUrl, webUrl } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { hoy } from '../support/tablero';
import { ir } from '../support/ui';

test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true });

test('Movimientos vertical: periodo, agrupacion y pagina fuera del scroll interno', async ({
  page,
  apiComo,
  semilla,
}) => {
  expect(process.env.E2E_DB_NAME).toMatch(/^finanzas_e2e_mov_diseno_\d+$/);
  for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
  const api = await apiComo('superadmin');
  const marca = 'Diseno tableta filas';
  for (let i = 0; i < 14; i++) {
    await api.exigir('POST', '/api/v1/movements', {
      date: hoy(),
      kind: 2,
      effect: 2,
      flow: 2,
      description: marca + ' ' + i,
      amount: { amount: '6500', currency: 'COP' },
      links: { account: semilla.cuentas.ahorros, category: semilla.catalogos.mercado },
      idempotencyKey: 'e2e-mov-diseno-' + i,
    });
  }
  await ir(page, 'movements?periodo=' + hoy().slice(0, 7));
  const vista = page.locator('[data-slot=movimientos-vertical]');
  const filtro = vista.locator('[data-slot=periodo-rapido-tableta]').getByRole('combobox');
  await expect(filtro).toContainText('Este mes');
  await filtro.tap();
  for (const opcion of ['Este mes', 'Mes anterior', 'Este año', 'Todo']) {
    await expect(page.getByRole('option', { name: opcion, exact: true })).toBeVisible();
  }
  await page.getByRole('option', { name: 'Todo', exact: true }).tap();
  await expect(filtro).toContainText('Todo');

  await expect(vista.getByRole('button', { name: 'Agrupar por día', exact: true })).toHaveCount(0);
  const plegar = vista.locator('[data-slot=plegar-dias-movimientos-tableta]');
  await expect(plegar).toHaveAccessibleName(/Colapsar/);
  await plegar.tap();
  await expect(plegar).toHaveAccessibleName(/Expandir/);
  await expect(vista.locator('[data-slot=encabezado-de-grupo] [aria-expanded=true]')).toHaveCount(0);
  await plegar.tap();
  await expect(plegar).toHaveAccessibleName(/Colapsar/);
  await expect(vista.locator('[data-slot=encabezado-de-grupo] [aria-expanded=true]').first()).toBeVisible();

  const contenido = vista.locator('[data-testid=table-scroll]');
  const tamano = vista.getByRole('combobox', { name: /^Filas por página/ });
  await expect(tamano).toBeInViewport();
  await tamano.tap();
  await page.getByRole('option', { name: '10', exact: true }).tap();
  await expect(tamano).toContainText('10');
  const filas = contenido.locator('tr').filter({ has: page.locator('[data-slot=abrir-fila-movimiento-tableta]') });
  await expect(filas).toHaveCount(10);
  const caja = (await contenido.boundingBox())!;
  const pie = (await tamano.boundingBox())!;
  const primera = await filas.first().textContent();
  await contenido.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  expect(await contenido.evaluate((el) => el.scrollTop)).toBeGreaterThan(20);
  expect((await tamano.boundingBox())!.y).toBeCloseTo(pie.y, 0);
  await vista
    .locator('[data-slot=tabla-movimientos-estandar] footer')
    .getByRole('button', { name: /siguiente/i })
    .tap();
  await expect(vista.getByRole('combobox', { name: /página.*: 2/i })).toBeVisible();
  await expect.poll(() => filas.first().textContent()).not.toBe(primera);
  expect(await contenido.evaluate((el) => el.scrollTop)).toBe(0);
  expect((await contenido.boundingBox())!.height).toBeCloseTo(caja.height, 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});
