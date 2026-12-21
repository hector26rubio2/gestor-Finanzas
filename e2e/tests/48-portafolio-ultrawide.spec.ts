import { expect, test } from '../support/fixtures';
import { nombres } from '../support/semilla';
import { ir, panelLateral } from '../support/ui';

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1080 },
  { width: 3440, height: 1440 },
]) {
  test(`Patrimonio ${viewport.width}: alterna gráfica y abre el detalle lateral`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await ir(page, 'portfolio');
    const portafolio = page.locator(
      viewport.width < 2560 ? '[data-slot=patrimonio-escritorio]' : '[data-slot=patrimonio-ultra]',
    );
    const graficas = portafolio.locator('[data-slot=columna-de-graficas]');
    const activos = portafolio.locator('[data-slot=columna-de-activos]');
    const selector = graficas.locator('[data-slot=selector-grafica-de-cartera]');
    await expect(portafolio).toBeVisible();
    await expect(graficas).toBeVisible();
    await expect(activos).toBeVisible();
    const [izquierda, derecha] = await Promise.all([graficas.boundingBox(), activos.boundingBox()]);
    expect(izquierda).not.toBeNull();
    expect(derecha).not.toBeNull();
    expect(derecha!.x).toBeGreaterThanOrEqual(izquierda!.x + izquierda!.width);
    const fila = activos.getByRole('row').filter({ hasText: nombres.inversion });
    await expect(fila).toBeVisible();
    expect(await activos.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);

    await selector.getByText('Evolución', { exact: true }).click();
    await expect(graficas.locator('[data-slot=evolucion-de-cartera]')).toBeVisible();
    await expect(fila).toBeVisible();
    await selector.getByText('Costo y valor', { exact: true }).click();
    await expect(graficas.locator('[data-slot=evolucion-de-cartera]')).toHaveCount(0);

    await fila.locator('td[data-key=name]').getByRole('button').click({ timeout: 6000 });
    const panel = panelLateral(page);
    await expect(panel).toBeVisible();
    await expect(panel.locator('[data-slot=inversion-informacion-general] summary')).toBeVisible();
    await expect(panel.locator('details[data-tour=detalle-operaciones] summary')).toBeVisible();
    await expect(panel.getByText(nombres.inversion, { exact: true }).first()).toBeVisible();
    await expect(portafolio).toBeVisible();
  });
}
