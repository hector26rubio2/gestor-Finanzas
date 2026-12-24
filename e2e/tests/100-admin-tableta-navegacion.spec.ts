import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

for (const viewport of [
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
]) {
  test.describe(`Administración Tableta ${viewport.width}`, () => {
    test.use({ viewport, hasTouch: true, serviceWorkers: 'block' });
    test('Usuarios abre la ficha y se vuelve a la lista', async ({ paginaComo }) => {
      const pagina = await paginaComo('superadmin');
      await pagina.setViewportSize(viewport);
      await ir(pagina, 'admin?tab=users');
      const vista = pagina.locator('[data-slot=admin-tableta]');
      await expect(vista.locator('[data-seccion=users]')).toHaveAttribute('aria-current', 'page');
      const usuario = vista.getByRole('button', { name: /^Gestionar:/ }).first();
      await usuario.tap();
      await expect(pagina.locator('app-ficha-usuario')).toBeVisible();
      if (viewport.width < viewport.height)
        await pagina.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).tap();
      await expect(usuario).toBeVisible();
      expect(await pagina.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    });
    test('Preferencias cambia de sección y abre el estudio de tema', async ({ page }) => {
      await ir(page, 'settings');
      const vista = page.locator('[data-slot=preferencias-tableta]');
      await expect(vista).toBeVisible();
      await vista.getByRole('button', { name: /Crear mi tema/ }).tap();
      await expect(page.locator('fin-theme-studio fin-theme-preview')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    });
    test('Funcionalidades pagina y reinicia al buscar', async ({ paginaComo }) => {
      const pagina = await paginaComo('superadmin');
      await pagina.setViewportSize(viewport);
      const marcas = Array.from({ length: 23 }, (_, i) => ({
        key: 'prueba_tableta_' + String(i).padStart(2, '0'),
        organizationId: null,
        userId: null,
        updatedAt: '2026-12-20T12:00:00Z',
        isEnabled: true,
      }));
      await pagina.route(/\/api\/v1\/superadmin\/feature-flags(?:[?].*)?$/, (route) =>
        route.request().method() === 'GET' ? route.fulfill({ json: marcas }) : route.continue(),
      );
      await ir(pagina, 'admin?tab=flags');
      const vista = pagina.locator('[data-slot=funcionalidades-espacio]');
      const filas = vista.locator('tbody tr');
      const paginador = vista.locator('[data-slot=paginador-funcionalidades]');
      await expect(filas).toHaveCount(10);
      await paginador.getByRole('button', { name: '2', exact: true }).tap();
      await expect(filas.first()).toContainText('prueba_tableta_10');
      await paginador.getByRole('button', { name: '3', exact: true }).tap();
      await expect(filas).toHaveCount(3);
      await vista.locator('[data-tour=admin-banderas-buscar] input').fill('prueba_tableta_00');
      await expect(filas).toHaveCount(1);
      await expect(filas.first()).toContainText('prueba_tableta_00');
      expect(await pagina.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    });
  });
}
