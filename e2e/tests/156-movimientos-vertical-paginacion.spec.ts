import { apiUrl, carril, webUrl } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { hoy } from '../support/tablero';
import { ir } from '../support/ui';

test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true });

test('Movimientos vertical: la lista se desplaza por dentro y cambia de página', async ({ page, apiComo, semilla }) => {
  expect(carril.dbName).toMatch(/^finanzas_e2e/);
  for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
  const api = await apiComo('superadmin');
  const marca = 'Diseno tableta filas';
  for (let i = 0; i < 45; i++) {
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
  const contenido = vista.locator('[data-slot=lista-desplazable]');
  const filas = contenido.locator('[data-slot=fila-de-movimiento]');
  await expect(filas.first()).toBeVisible();
  const caja = (await contenido.boundingBox())!;
  expect(caja.y + caja.height).toBeLessThanOrEqual(1024);
  const buscador = vista.getByRole('search');
  const altoDelBuscador = (await buscador.boundingBox())!.y;
  const primera = await filas.first().innerText();
  await contenido.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  expect(await contenido.evaluate((el) => el.scrollTop)).toBeGreaterThan(20);
  expect((await buscador.boundingBox())!.y).toBeCloseTo(altoDelBuscador, 0);
  const siguiente = contenido.getByRole('button', { name: /siguiente/i });
  await expect(siguiente).toBeInViewport();
  await siguiente.tap();
  await expect.poll(() => filas.first().innerText()).not.toBe(primera);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});
