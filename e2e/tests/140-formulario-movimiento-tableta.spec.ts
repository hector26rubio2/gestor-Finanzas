import { expect, test } from '../support/fixtures';
import { dialogo, ir } from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Formulario de Movimientos en Tableta ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test('mantiene los campos y su foco dentro del formulario', async ({ page }, info) => {
      await ir(page, 'movements');
      const abrir = page.locator('[data-tour=nuevo-movimiento]');
      await abrir.tap();
      const formulario = page.locator('[data-slot=formulario-de-movimiento]');
      await expect(formulario).toBeVisible();
      const gasto = dialogo(page).getByRole('tab', { name: 'Gasto', exact: true });
      await gasto.tap();
      await expect(gasto).toHaveAttribute('aria-selected', 'true');
      const campos = formulario.locator('[data-slot=campos-del-movimiento]');
      const monto = campos.locator('input[name=amount]');
      const descripcion = campos.locator('input[name=description],textarea[name=description]').first();
      const tipo = formulario.locator('[data-tour=form-operacion] [data-slot=select-trigger]').first();
      await expect(monto).toBeVisible();
      await expect(descripcion).toBeVisible();
      await expect(tipo).toBeVisible();

      const comprobarCampos = async () => {
        await expect
          .poll(() =>
            campos.evaluate((zona) => {
              const caja = zona.getBoundingClientRect();
              const activos = [
                ...zona.querySelectorAll<HTMLElement>('input:not([type=hidden]),textarea,button[role=combobox]'),
              ].filter((el) => el.getClientRects().length > 0);
              const fuera = activos.flatMap((el) => {
                const rect = el.getBoundingClientRect();
                return rect.width && (rect.left < caja.left - 1 || rect.right > caja.right + 1)
                  ? [el.getAttribute('aria-label') ?? el.getAttribute('name') ?? el.tagName]
                  : [];
              });
              return { fuera, desborde: Math.max(0, zona.scrollWidth - zona.clientWidth), total: activos.length > 2 };
            }),
          )
          .toEqual({ fuera: [], desborde: 0, total: true });
      };
      await comprobarCampos();

      for (const input of [monto, descripcion]) {
        await input.tap();
        await expect(input).toBeFocused();
        const caretDentro = await input.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const w = Math.min(10, r.width / 4);
          const h = Math.min(4, r.height / 4);
          return [r.top + h, r.top + r.height / 2].every((y) =>
            [r.left + w, r.right - w].every((x) => {
              const destino = document.elementFromPoint(x, y);
              return destino === el || (destino != null && el.contains(destino));
            }),
          );
        });
        expect(caretDentro).toBe(true);
      }
      await monto.fill('12000');
      await descripcion.fill('Prueba local sin guardar');
      await expect(descripcion).toHaveValue('Prueba local sin guardar');

      const cursorDeEdicionFuera = await tipo.evaluate(
        (el) =>
          ['text', 'vertical-text'].includes(getComputedStyle(el).cursor) ||
          [...el.querySelectorAll('*')].some((hijo) =>
            ['text', 'vertical-text'].includes(getComputedStyle(hijo).cursor),
          ),
      );
      expect(cursorDeEdicionFuera).toBe(false);
      await tipo.tap();
      const lista = page.getByRole('listbox');
      await expect(lista).toBeVisible();
      const desplegable = (await lista.boundingBox())!;
      expect(desplegable.x).toBeGreaterThanOrEqual(0);
      expect(desplegable.x + desplegable.width).toBeLessThanOrEqual(width + 1);
      await page.keyboard.press('Escape');
      await expect(lista).toBeHidden();
      await comprobarCampos();
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
        .toBeLessThanOrEqual(1);
      await page.screenshot({ path: info.outputPath('formulario-movimiento-tableta.png'), animations: 'disabled' });
      await page.keyboard.press('Escape');
      await expect(formulario).toBeHidden();
    });
  });
}
