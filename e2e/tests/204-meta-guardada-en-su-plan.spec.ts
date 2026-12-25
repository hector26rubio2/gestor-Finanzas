import { expect, test } from '../support/fixtures';
import { identificadorDeCorrida } from '../support/entorno';
import { ir } from '../support/ui';

const ruta = '/api/v1/planning/plans/purchases';

for (const [dispositivo, width, height] of [
  ['celular', 390, 844],
  ['tableta', 1024, 768],
] as const) {
  test.describe(`Meta en su plan · ${dispositivo}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: dispositivo === 'celular' });

    test(`PLA-21 la meta queda guardada en el plan abierto en ${dispositivo}`, async ({
      page,
      apiComo,
      vigilancia,
    }) => {
      const api = await apiComo('superadmin');
      const nombre = `Plan ${dispositivo} ${identificadorDeCorrida}`;
      const meta = `Meta ${dispositivo}`;
      const plan = await api.exigir<{ id: string }>('POST', ruta, {
        name: nombre,
        layoutJson: JSON.stringify({ version: 1, compra: { nombre, monto: 90000, cuotas: 1, tasa: 0, mes: 1 } }),
      });
      const seccion = (texto: string) =>
        page
          .locator('main')
          .getByRole(dispositivo === 'celular' ? 'tab' : 'button', { name: texto, exact: true })
          .click();
      const abrirPlan = async () => {
        await ir(page, 'planning');
        await seccion('Simulador');
        await page.getByRole('tab', { name: 'Compra', exact: true }).click();
        if (dispositivo === 'celular') {
          await page.locator('[data-slot=plan-movil]').click();
          await page.getByRole('menuitemradio', { name: nombre, exact: true }).click();
        } else {
          await page.getByRole('combobox', { name: /Mis planes/ }).click();
          await page.getByRole('option', { name: nombre, exact: true }).click();
        }
        await seccion('Metas');
      };

      await abrirPlan();
      await page.getByRole('button', { name: 'Nueva meta' }).click();
      const hoja = page.locator('[data-slot=form-meta-ultra]');
      await hoja.getByRole('textbox', { name: 'Nombre de la meta' }).fill(meta);
      await hoja.getByRole('textbox', { name: 'Monto objetivo' }).fill('1000000');
      await hoja.getByRole('textbox', { name: 'Apartar al mes' }).fill('250000');
      const marca = vigilancia.marca();
      await page.getByRole('button', { name: 'Guardar meta en el plan', exact: true }).click();
      await expect
        .poll(() => vigilancia.exitosasDesde(marca, /^(PUT|PATCH) .*\/planning\/plans\/purchases\//).length)
        .toBe(1);
      const { layoutJson } = await api.exigir<{ layoutJson: string }>('GET', `${ruta}/${plan.id}`);
      expect(JSON.parse(layoutJson).metasReparto).toContainEqual(
        expect.objectContaining({ nombre: meta, objetivo: 1000000, aporte: 250000 }),
      );

      await page.reload({ waitUntil: 'domcontentloaded' });
      await abrirPlan();
      await expect(page.locator('[data-slot=metas-personalizadas]')).toContainText(meta);
    });
  });
}
