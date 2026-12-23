import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

const mesAnterior = () => {
  const hoy = new Date();
  const mes = new Date(Date.UTC(hoy.getFullYear(), hoy.getMonth() - 1, 1));
  return mes.toISOString().slice(0, 7);
};

for (const [width, height, zona] of [
  [768, 1024, 'vertical'],
  [1024, 768, 'horizontal'],
] as const) {
  test.describe('Agrupacion de la tabla en Tableta ' + zona, () => {
    test.use({ viewport: { width, height }, hasTouch: true });
    test('pliega un día y todos los días sin cambiar los registros', async ({ page }) => {
      await ir(page, 'movements?periodo=' + mesAnterior());
      const vista = page.locator('[data-slot=movimientos-' + zona + ']');
      const agrupar = vista.getByRole('button', { name: 'Agrupar por día', exact: true });
      const grupos = vista.locator('table [data-slot=encabezado-de-grupo]');
      const filas = vista.locator('table [data-slot=abrir-fila-movimiento-tableta]');
      await expect(agrupar).toHaveCount(0);
      const primero = grupos.nth(0).getByRole('button').first();
      const segundo = grupos.nth(1).getByRole('button').first();
      await expect(primero).toHaveAttribute('aria-expanded', 'true');
      await expect(segundo).toHaveAttribute('aria-expanded', 'true');
      const cuerpoId = await primero.getAttribute('aria-controls');
      expect(cuerpoId).toBeTruthy();
      const cuerpo = vista.locator('[id="' + cuerpoId + '"]');
      await expect(cuerpo).toBeVisible();
      const total = await filas.count();
      const cantidad = await cuerpo.locator('[data-slot=abrir-fila-movimiento-tableta]').count();
      expect(cantidad).toBeGreaterThan(0);
      await primero.tap();
      await expect(primero).toHaveAttribute('aria-expanded', 'false');
      await expect(cuerpo).toBeHidden();
      await expect(segundo).toHaveAttribute('aria-expanded', 'true');
      await expect(filas).toHaveCount(total - cantidad);
      await primero.press('Space');
      await expect(primero).toHaveAttribute('aria-expanded', 'true');
      await expect(filas).toHaveCount(total);
      const plegar = vista.getByRole('button', { name: 'Colapsar todos los días', exact: true });
      await plegar.tap();
      await expect(filas).toHaveCount(0);
      await expect(grupos.nth(1)).toBeAttached();
      await vista.getByRole('button', { name: 'Expandir todos los días', exact: true }).tap();
      await expect(filas).toHaveCount(total);
    });
  });
}
