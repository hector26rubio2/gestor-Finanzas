import { expect, test } from '../support/fixtures';
import { nombres } from '../support/semilla';
import { atajo, ir } from '../support/ui';

for (const [width, height, tipo] of [
  [768, 1024, 'Tableta'],
  [1024, 768, 'Tableta'],
  [1440, 900, 'Escritorio'],
  [2560, 1080, 'Ultrawide'],
] as const) {
  test.describe('Responsabilidad flotante en ' + tipo + ' ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: tipo === 'Tableta', reducedMotion: 'reduce' });
    test('popover con X anclado: Propia, persona y reparto sin mover el formulario', async ({ page }) => {
      page.setDefaultTimeout(8500);
      await ir(page, 'movements');
      await atajo(page, 'n', 'g');
      const cuenta = page.locator('[data-tour=form-cuenta]:visible [data-slot=select-trigger]').first();
      await expect(cuenta).toBeVisible();
      await cuenta.click();
      await page.getByRole('option', { name: nombres.tarjeta, exact: false }).first().click();
      const seleccion = page.locator('[data-slot=selector-responsabilidad]');
      const formulario = seleccion.locator('xpath=ancestor::form[1]');
      await expect(seleccion).toContainText('Propia');
      await seleccion.scrollIntoViewIfNeeded();
      const antes = (await formulario.boundingBox())!;
      const dialogos = await page.locator('[aria-modal=true]:visible').count();
      const panel = page.locator('[data-slot=responsabilidad-flotante]');
      const propia = panel.getByRole('option', { name: 'Propia', exact: true });
      const posicion = () =>
        seleccion.evaluate((button) => {
          const rect = button.getBoundingClientRect();
          const offsets: Array<[number, number]> = [];
          for (let node = button.parentElement; node; node = node.parentElement) {
            if (node.scrollHeight > node.clientHeight + 1 || node.scrollWidth > node.clientWidth + 1) {
              offsets.push([node.scrollLeft, node.scrollTop]);
            }
          }
          return {
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            windowX: window.scrollX,
            windowY: window.scrollY,
            offsets,
          };
        });
      const referencia = await posicion();
      const centro = (await seleccion.boundingBox())!;
      if (tipo === 'Tableta') {
        await page.touchscreen.tap(centro.x + centro.width / 2, centro.y + centro.height / 2);
      } else {
        await page.mouse.click(centro.x + centro.width / 2, centro.y + centro.height / 2);
      }
      await expect(panel).toBeVisible();
      expect(await posicion()).toEqual(referencia);
      const visibleAlPuntero = await panel.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const at = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        return !!at && element.contains(at);
      });
      expect(visibleAlPuntero).toBe(true);
      const trigger = (await seleccion.boundingBox())!;
      const menu = (await panel.boundingBox())!;
      expect(menu.x).toBeGreaterThanOrEqual(0);
      expect(menu.x + menu.width).toBeLessThanOrEqual(width + 1);
      expect(Math.min(menu.x + menu.width, trigger.x + trigger.width) - Math.max(menu.x, trigger.x)).toBeGreaterThan(0);
      expect(
        Math.min(Math.abs(menu.y - trigger.y - trigger.height), Math.abs(trigger.y - menu.y - menu.height)),
      ).toBeLessThan(28);
      expect(Math.abs((await formulario.boundingBox())!.height - antes.height)).toBeLessThanOrEqual(2);
      await expect(page.locator('[aria-modal=true]:visible')).toHaveCount(dialogos);
      const equis = panel.getByRole('button', { name: /Cerrar/ });
      await expect(equis).toBeVisible();
      await equis.click();
      await expect(panel).toBeHidden();
      await expect(seleccion).toBeFocused();
      await expect(formulario).toBeVisible();
      await seleccion.press('Enter');
      await propia.focus();
      await propia.press('ArrowDown');
      await expect(panel.getByRole('option').nth(1)).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(panel).toBeHidden();
      await expect(seleccion).toBeFocused();

      await seleccion.click();
      await panel
        .getByRole('option', { name: new RegExp(nombres.persona) })
        .first()
        .click();
      await expect(seleccion).toContainText(nombres.persona);
      await expect(panel).toBeHidden();
      await expect(page.getByRole('spinbutton', { name: 'Porcentaje', exact: true })).toHaveCount(0);
      await seleccion.click();
      await panel.getByRole('option', { name: 'Dividir por porcentajes', exact: true }).click();
      await expect(seleccion).toContainText('Dividir por porcentajes');
      await expect(page.getByRole('spinbutton', { name: 'Porcentaje', exact: true })).toHaveValue('50');
      await expect(page.getByRole('alert').filter({ hasText: /Elige personas distintas/ })).toHaveCount(0);
      await seleccion.click();
      await propia.click();
      await expect(seleccion).toContainText('Propia');
      await expect(page.getByRole('spinbutton', { name: 'Porcentaje', exact: true })).toHaveCount(0);
      await expect(page.locator('[aria-modal=true]:visible')).toHaveCount(dialogos);
      const mas = page.locator('[data-slot=abrir-alta-persona-responsable]');
      const alta = page.locator('[data-slot=alta-persona-responsable]');
      const formularioAntesDelAlta = (await formulario.boundingBox())!;
      const posicionAntesDelAlta = await posicion();
      const masRect = (await mas.boundingBox())!;
      if (tipo === 'Tableta') {
        await page.touchscreen.tap(masRect.x + masRect.width / 2, masRect.y + masRect.height / 2);
      } else {
        await page.mouse.click(masRect.x + masRect.width / 2, masRect.y + masRect.height / 2);
      }
      await expect(alta).toBeVisible();
      expect(await posicion()).toEqual(posicionAntesDelAlta);
      expect(Math.abs((await formulario.boundingBox())!.height - formularioAntesDelAlta.height)).toBeLessThanOrEqual(2);
      expect(
        await alta.evaluate((element) => {
          const rect = element.getBoundingClientRect();
          const at = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
          return !!at && element.contains(at);
        }),
      ).toBe(true);
      await alta.locator('input[name=nuevaPersonaResponsable]').fill('Persona local sin guardar');
      await alta.getByRole('button', { name: /Cerrar/ }).click();
      await expect(alta).toBeHidden();
      await expect(mas).toBeFocused();
      await expect(formulario).toBeVisible();
      expect(await posicion()).toEqual(posicionAntesDelAlta);
    });
  });
}
