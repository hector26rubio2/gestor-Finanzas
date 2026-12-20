import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Crear informe es la tercera pestaña y se puede abrir en las cuatro vistas de Reportes', async ({ page }) => {
  page.setDefaultTimeout(10_000);
  for (const [width, height, dispositivo] of [
    [390, 844, 'movil'],
    [820, 1050, 'tableta'],
    [1440, 900, 'escritorio'],
    [2560, 1080, 'ultra'],
  ] as const) {
    await page.setViewportSize({ width, height });
    await ir(page, 'reports');
    const vista = page.locator('[data-slot="reportes-' + dispositivo + '"]');
    const pestañas = vista.locator('[data-tour="reportes-pestanas"]');
    const creador = vista.locator('[data-slot="seccion-crear-informe"]');
    await expect(pestañas.getByRole('tab')).toHaveText(['Resumen', 'Explorador', 'Crear informe']);
    if (dispositivo === 'movil') {
      await expect.poll(() => pestañas.evaluate((nodo) => nodo.scrollWidth - nodo.clientWidth)).toBeLessThanOrEqual(1);
    }
    const pestaña = pestañas.getByRole('tab', { name: 'Crear informe', exact: true });
    await pestaña.click();
    await expect(pestaña).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/vista=builder/);
    await expect(creador).toBeVisible();
    await expect(vista.locator('fin-seccion-explorador')).toHaveCount(0);
    if (dispositivo === 'ultra') {
      await expect(creador).toHaveCSS('overflow-y', 'auto');
      await page.reload();
      await expect(pestaña).toHaveAttribute('aria-selected', 'true');
      await expect(creador).toBeVisible();
    }
    await pestañas.getByRole('tab', { name: 'Explorador', exact: true }).click();
    await expect(vista.locator('fin-seccion-explorador')).toBeVisible();
    await expect(creador).toHaveCount(0);
    await pestañas.getByRole('tab', { name: 'Resumen', exact: true }).click();
    await expect(pestañas.getByRole('tab', { name: 'Resumen', exact: true })).toHaveAttribute('aria-selected', 'true');
  }
});
