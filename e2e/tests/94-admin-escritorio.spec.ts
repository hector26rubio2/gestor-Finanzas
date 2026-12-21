import { expect, test } from '../support/fixtures';
import { apiUrl } from '../support/entorno';
import { ir } from '../support/ui';

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
]) {
  test(`Administración Escritorio ${viewport.width} conserva el espacio y las siete secciones`, async ({ page }) => {
    test.skip(
      !/^finanzas_e2e_admin_escritorio_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
        new URL(apiUrl).hostname !== 'localhost',
      'Solo datos ficticios en base de prueba local',
    );
    await page.setViewportSize(viewport);
    await ir(page, 'admin');
    const vista = page.locator('[data-slot=admin-escritorio]');
    const riel = vista.locator('[data-slot=riel-de-admin]');
    const indicadores = vista.locator('[data-slot=admin-kpi-compacto]');
    await expect(riel.locator('[data-seccion]')).toHaveCount(7);
    await expect(indicadores).toHaveCount(5);
    expect(
      await indicadores.evaluateAll((els) => new Set(els.map((el) => Math.round(el.getBoundingClientRect().top))).size),
    ).toBe(1);
    const secciones = [
      ['users', '[data-slot=consola-ultra-de-usuarios]'],
      ['roles', '[data-slot=roles-espacio]'],
      ['organizations', '[data-slot=consola-ultra-de-organizaciones]'],
      ['flags', '[data-slot=funcionalidades-espacio]'],
      ['audit', '[data-slot=auditoria-ultrawide]'],
      ['errors', '[data-slot=errores-ultrawide]'],
      ['summary', '[data-slot=admin-summary-indicadores]'],
    ];
    for (const [id, selector] of secciones) {
      const boton = riel.locator(`[data-seccion=${id}]`);
      await boton.click();
      await expect(boton).toHaveAttribute('aria-current', 'page');
      const seccion = vista.locator(selector);
      await expect(seccion).toBeVisible();
      if (id === 'users') {
        const gestionar = seccion.getByRole('button', { name: /^Gestionar:/ }).first();
        await gestionar.click();
        const ficha = seccion.locator('[data-slot=ficha-del-usuario]');
        await expect(ficha.getByRole('tab', { name: 'Permisos efectivos' })).toHaveAttribute('aria-selected', 'true');
        const grupo = ficha.locator('[data-slot=permisos-efectivos] details').first();
        await grupo.locator('summary').click();
        await expect(grupo.locator('li').first()).toBeVisible();
      }
      expect(await seccion.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
  });
}
