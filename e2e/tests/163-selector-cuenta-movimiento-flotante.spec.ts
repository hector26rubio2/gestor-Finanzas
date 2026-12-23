import { expect, test } from '../support/fixtures';
import { nombres } from '../support/semilla';
import { atajo, ir } from '../support/ui';

const dispositivos = [
  { titulo: 'Tableta vertical', width: 768, height: 1024, touch: true },
  { titulo: 'Tableta horizontal', width: 1024, height: 768, touch: true },
  { titulo: 'Escritorio', width: 1440, height: 900, touch: false },
  { titulo: 'Ultrawide', width: 2560, height: 1080, touch: false },
] as const;

for (const d of dispositivos) {
  test.describe('Selector flotante de Cuenta · ' + d.titulo, () => {
    test.use({ viewport: { width: d.width, height: d.height }, hasTouch: d.touch });

    test('abre anclado sin mover el formulario, Escape cierra solo el menú y seleccionar no abre otro formulario', async ({
      page,
    }) => {
      await ir(page, 'movements');
      await atajo(page, 'n', 'g');
      const campo = page.locator('[data-tour=form-cuenta]:visible').first();
      const trigger = campo.locator('[data-slot=select-trigger]').first();
      const formulario = campo.locator('xpath=ancestor::form[1]');
      await expect(formulario).toBeVisible();
      await expect(trigger).toBeVisible();
      const modalCount = await page.locator('[aria-modal=true]:visible').count();
      await trigger.scrollIntoViewIfNeeded();
      await trigger.focus();
      await trigger.click({ trial: true });
      const cajaInicial = (await formulario.boundingBox())!;
      const cuenta = page.getByRole('option', { name: nombres.ahorros, exact: false }).first();
      const lista = page.getByRole('listbox').filter({ has: cuenta }).first();
      // El listbox interno tiene todas las filas; el host limita y desplaza su altura visible.
      const menu = page.locator('hlm-select-content').filter({ has: lista }).first();

      await trigger.focus();
      await trigger.press('Enter');
      await expect(cuenta).toBeVisible();
      await expect(lista).toBeVisible();
      await expect(menu).toBeVisible();
      await expect(page.locator('[aria-modal=true]:visible')).toHaveCount(modalCount);
      await expect
        .poll(async () => {
          const boton = (await trigger.boundingBox())!;
          const panel = (await menu.boundingBox())!;
          const superposicionX = Math.min(boton.x + boton.width, panel.x + panel.width) - Math.max(boton.x, panel.x);
          const cerca = Math.min(
            Math.abs(panel.y - boton.y - boton.height),
            Math.abs(boton.y - panel.y - panel.height),
          );
          return superposicionX >= Math.min(boton.width, panel.width) / 2 && cerca < 28;
        })
        .toBe(true);
      const cajaAbierta = (await formulario.boundingBox())!;
      for (const eje of ['x', 'y', 'width', 'height'] as const) {
        expect(
          Math.abs(cajaInicial[eje] - cajaAbierta[eje]),
          'geometría estable del formulario: ' + eje,
        ).toBeLessThanOrEqual(2);
      }

      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      await expect(formulario).toBeVisible();
      await expect(trigger).toBeFocused();

      await trigger.click();
      await cuenta.click();
      await expect(menu).toBeHidden();
      await expect(formulario).toBeVisible();
      await expect(trigger).toContainText(nombres.ahorros);
      await expect(page.locator('[aria-modal=true]:visible')).toHaveCount(modalCount);
    });
  });
}
