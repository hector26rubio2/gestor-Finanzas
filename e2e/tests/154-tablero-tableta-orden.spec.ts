import type { Page } from '@playwright/test';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

const guardado = (page: Page) =>
  page.waitForResponse((r) => r.request().method() === 'PUT' && /\/api\/v1\/dashboards\//.test(r.url()) && r.ok());

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Tableta: editar tablero propio ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
    test('personalización visible, teclado y arrastre táctil con guardado y recarga', async ({ page }) => {
      await ir(page, 'dashboard?vista=tablero');
      const vista = page.locator('fin-inicio-tableta-explorar');
      const selector = vista.locator('fin-selector-de-tableros');
      await selector.locator('[data-tour=tablero-nuevo]').tap();
      const nuevo = selector.locator('[data-slot=tablero-acciones-panel]');
      await expect(nuevo).toBeVisible();
      const nombre = 'Tablero táctil de prueba ' + width;
      await nuevo.getByRole('textbox').fill(nombre);
      const creado = page.waitForResponse(
        (r) => r.request().method() === 'POST' && /\/api\/v1\/dashboards$/.test(new URL(r.url()).pathname) && r.ok(),
      );
      await nuevo.locator('button[type=submit]').tap();
      await creado;
      await expect(selector.locator('[data-slot=tablero-selector]')).toContainText(nombre);
      const grid = vista.locator('[data-slot=tablero-grid]');
      const nodos = grid.locator('fin-flow-item[data-flow-id]');
      const ids = () => nodos.evaluateAll((items) => items.map((item) => item.getAttribute('data-flow-id')));
      await expect.poll(async () => (await ids()).length).toBeGreaterThanOrEqual(2);
      const antes = await ids();
      const [primero, segundo] = antes;
      const tarjeta = (id: string | null) => grid.locator('fin-flow-item[data-flow-id="' + id + '"]');
      const asa = (id: string | null) => tarjeta(id).getByRole('button', { name: /Arrastra para mover/ });
      const activar = () => selector.getByRole('button', { name: 'Personalizar', exact: true }).tap();

      await activar();
      await expect(vista.locator('[data-tour=dashboard-panel]')).toBeVisible();
      const primera = asa(primero);
      await expect(primera).toBeVisible();
      await primera.focus();
      await expect(primera).toBeFocused();
      const tecladoGuardado = guardado(page);
      await primera.press('ArrowDown');
      await tecladoGuardado;
      await expect.poll(async () => (await ids()).slice(0, 2)).toEqual([segundo, primero]);
      await page.reload();
      await expect.poll(async () => (await ids()).slice(0, 2)).toEqual([segundo, primero]);

      await activar();
      await primera.scrollIntoViewIfNeeded();
      const origen = (await primera.boundingBox())!;
      const destino = (await tarjeta(segundo).boundingBox())!;
      const x0 = origen.x + origen.width / 2;
      const y0 = origen.y + origen.height / 2;
      const x1 = destino.x + destino.width / 2;
      const y1 = Math.min(destino.y + destino.height - 18, Math.max(100, destino.y + destino.height / 2));
      expect(y0).toBeGreaterThan(0);
      expect(y0).toBeLessThan(height);
      expect(y1).toBeGreaterThan(0);
      expect(y1).toBeLessThan(height);
      const sesion = await page.context().newCDPSession(page);
      const arrastreGuardado = guardado(page);
      await sesion.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
      for (let i = 1; i <= 18; i++) {
        await sesion.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: x0 + ((x1 - x0) * i) / 18, y: y0 + ((y1 - y0) * i) / 18 }],
        });
      }
      await sesion.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(async () => (await ids()).slice(0, 2)).toEqual([primero, segundo]);
      await arrastreGuardado;
      await page.reload();
      await expect.poll(async () => (await ids()).slice(0, 2)).toEqual([primero, segundo]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    });
  });
}
