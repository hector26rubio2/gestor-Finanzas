import { expect, test } from '../support/fixtures';
import { iniciarApiComo } from '../support/roles';
import { ir } from '../support/ui';

test('ADM-30 con dos organizaciones las acciones de la tabla se ven sin desplazarla', async ({ page }) => {
  const admin = await iniciarApiComo('superadmin');
  const nombre = `Organización para medir acciones ${Date.now()}`;
  await admin.exigir('POST', '/api/v1/superadmin/organizations', { name: nombre, baseCurrency: 'COP' });

  for (const width of [1280, 1366, 1440, 1920]) {
    await page.setViewportSize({ width, height: 720 });
    await ir(page, 'admin?tab=organizations');
    const tabla = page.locator('app-admin-organizations-tabla [data-testid=table-scroll]');
    const gestionar = tabla.getByRole('button', { name: 'Gestionar' }).first();
    await expect(tabla.getByText(nombre)).toBeVisible();
    await expect(gestionar).toBeVisible();

    const sobrante = await tabla.evaluate((el) => el.scrollWidth - el.clientWidth);
    const tapado = await gestionar.evaluate(
      (boton) =>
        boton.getBoundingClientRect().right -
        boton.closest('[data-testid=table-scroll]')!.getBoundingClientRect().right,
    );

    expect.soft(sobrante, `ancho ${width}: la tabla no se desborda`).toBeLessThanOrEqual(1);
    expect.soft(tapado, `ancho ${width}: Gestionar queda a la vista`).toBeLessThanOrEqual(0);
  }
});
