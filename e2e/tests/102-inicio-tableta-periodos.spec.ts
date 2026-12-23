import { apiUrl, webUrl } from '../support/entorno';
import { expect, test, type Locator } from '../support/fixtures';
import { ir } from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Períodos Inicio Tableta ' + width + '×' + height, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test('Semana y Año usan los mismos controles completos que Escritorio', async ({ page }) => {
      test.skip(
        !/^finanzas_e2e_inicio_periodos_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
          [apiUrl, webUrl].some((url) => new URL(url).hostname !== 'localhost'),
        'Base ficticia exclusiva y servidores locales',
      );
      await ir(page, 'dashboard?vista=resumen');
      const inicio = page.locator('fin-inicio-tableta');
      const chip = inicio.locator('[data-slot=selector-periodo-chip]');
      await chip.tap();
      const panel = page.locator('[data-slot=selector-periodo-panel]');
      const modos = panel.getByRole('tablist');
      await modos.getByRole('tab', { name: 'Semana', exact: true }).tap();
      const seleccionar = async (campo: Locator, nombre: string | RegExp) => {
        await campo.getByRole('combobox').tap();
        await page.getByRole('option', { name: nombre, exact: true }).tap();
        await expect(panel).toBeVisible();
      };
      const anio = panel.locator('[data-slot=selector-periodo-elegir-anio]');
      await seleccionar(anio, '2023');
      await seleccionar(panel.locator('[data-slot=selector-periodo-mes-semana]'), /^julio$/i);
      const semanas = panel.locator('[data-slot=selector-periodo-semanas]').getByRole('button');
      await expect(semanas).toHaveCount(6);
      await semanas.first().tap();
      await expect(chip).toContainText('Semana 26');
      const rango = (await panel.locator('[data-slot=selector-periodo-resumen]').innerText()).trim();
      await expect(chip).toContainText(rango);

      await expect
        .poll(() =>
          Promise.all([panel.boundingBox(), chip.boundingBox()]).then((cajas) =>
            cajas.every((r) => !!r && r.x >= 0 && r.x + r.width <= width + 1),
          ),
        )
        .toBe(true);
      await expect.poll(() => chip.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);

      await modos.getByRole('tab', { name: 'Año', exact: true }).tap();
      await seleccionar(anio, '2004');
      await expect(chip).toContainText('2004');
      await panel.getByRole('button', { name: 'Listo', exact: true }).tap();
      await expect(panel).toHaveCount(0);
      await expect(chip).toContainText('2004');
      await inicio.locator('[data-slot=selector-periodo-siguiente]').tap();
      await expect(chip).toContainText('2005');
    });
  });
}
