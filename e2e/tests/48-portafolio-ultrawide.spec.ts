import { expect, test } from '../support/fixtures';
import { nombres } from '../support/semilla';
import { ir, panelLateral } from '../support/ui';

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1080 },
  { width: 3440, height: 1440 },
]) {
  test(`Patrimonio ${viewport.width}: la inversión elegida se detalla al lado y abre su ficha`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await ir(page, 'portfolio');
    const portafolio = page.locator(
      viewport.width < 2560 ? '[data-slot=patrimonio-escritorio]' : '[data-slot=patrimonio-ultra]',
    );
    const tabla = portafolio.locator('[data-slot=tabla-de-inversiones]');
    const detalle = portafolio.locator('[data-slot=detalle-de-inversion]');
    await expect(portafolio.locator('[data-slot=evolucion-de-cartera]')).toBeVisible();
    await expect(portafolio.locator('[data-slot=costo-valor]')).toBeVisible();
    const fila = tabla.getByRole('row').filter({ hasText: nombres.inversion });
    await fila.locator('td[data-key=name]').getByRole('button').click();
    await expect(detalle).toContainText(nombres.inversion);
    const [izquierda, derecha] = await Promise.all([tabla.boundingBox(), detalle.boundingBox()]);
    expect(derecha!.x).toBeGreaterThanOrEqual(izquierda!.x + izquierda!.width);
    expect(await tabla.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);

    await detalle.locator('[data-slot=abrir-ficha]').click();
    const panel = panelLateral(page);
    await expect(panel.locator('details[data-tour=detalle-operaciones] summary')).toBeVisible();
    await expect(panel.getByText(nombres.inversion, { exact: true }).first()).toBeVisible();
    await expect(portafolio).toBeVisible();
  });
}
