import { expect, test } from '../support/fixtures';
import { apiUrl } from '../support/entorno';
import { ir } from '../support/ui';

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
]) {
  test(`Planificación Escritorio ${viewport.width} mantiene las secciones de Ultrawide`, async ({ page }) => {
    test.skip(
      !/^finanzas_e2e_planificacion_escritorio_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
        new URL(apiUrl).hostname !== 'localhost',
      'Solo prueba datos ficticios en base local aislada',
    );
    await page.setViewportSize(viewport);
    await ir(page, 'planning');
    const vista = page.locator('[data-slot=planificacion-escritorio]');
    const centro = vista.locator('[data-slot=centro-de-planificacion]');
    const grafica = centro.locator('[data-slot=grafica-objetivo-plan]');
    const lienzo = centro.locator('[data-slot=lienzo-proyeccion]');
    await expect(centro).toBeVisible();
    await vista.getByRole('tab', { name: 'Compra', exact: true }).click();
    const monto = centro.locator('fin-parametros-del-simulador input[finMonto]').first();
    await monto.fill('120000');
    await monto.blur();
    await expect(grafica).toBeVisible();
    await expect(lienzo.getByRole('tab')).toHaveCount(7);
    const secciones = vista.locator('[data-slot=secciones-del-plan]');
    await secciones.getByRole('tab', { name: 'Presupuestos', exact: true }).click();
    await expect(centro).toBeHidden();
    await expect(vista.locator('[data-slot=panel-presupuestos]')).toBeVisible();
    await secciones.getByRole('tab', { name: 'Simulador', exact: true }).click();
    await expect(centro).toBeVisible();
    await lienzo.locator('#brn-tabs-label-caja').click();
    await expect(centro.locator('[data-slot=liquidez-grafica]')).toBeVisible();
    await lienzo.locator('#brn-tabs-label-detalle').click();
    await expect(centro.locator('[data-slot=mes-a-mes-del-objetivo]')).toBeVisible();
    await lienzo.locator('#brn-tabs-label-seguimiento').click();
    await expect(centro.locator('fin-seguimiento-de-ejecucion')).toBeVisible();
    expect(await lienzo.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  });
}
