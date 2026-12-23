import { expect, test } from '../support/fixtures';
import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { nombres } from '../support/semilla';
import {
  atajo,
  buscarMovimientos,
  dialogo,
  elegir,
  esperarMovimiento,
  guardarMovimiento,
  ir,
  panelLateral,
} from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Operaciones de tarjeta en Tableta ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test('avance guarda el valor y lo conserva despues de recargar', async ({ page, vigilancia }) => {
      const descripcion = 'E2E avance Tableta ' + width + ' ' + identificadorDeCorrida;
      await ir(page, 'movements');
      await atajo(page, 'n', 'a');
      await expect(page.locator('[data-slot=formulario-tableta]')).toBeVisible();
      const resumen = await guardarMovimiento(page, vigilancia, {
        monto: 200_000,
        descripcion,
        selecciones: { 'Tarjeta del avance:': nombres.tarjeta, 'Cuenta donde entra el efectivo:': nombres.corriente },
      });
      expect(resumen).toMatch(/cash-advances/);
      await page.reload();
      await esperarMovimiento(page, descripcion, 200_000);
    });

    test('abono de tarjeta guarda motivo y monto despues de recargar', async ({ page, vigilancia }) => {
      const motivo = 'E2E abono Tableta ' + width + ' ' + identificadorDeCorrida;
      await ir(page, 'movements');
      await atajo(page, 'n', 'p');
      const panel = panelLateral(page);
      await expect(panel.getByText(/Valor del abono/)).toBeVisible();
      await panel.locator('input[inputmode=decimal]').first().fill('40000');
      await panel.getByLabel(/Motivo/).fill(motivo);
      const marca = vigilancia.marca();
      await panel.getByRole('button', { name: /Confirmar abono/ }).click();
      await expect.poll(() => vigilancia.exitosasDesde(marca, /card-payments/).length).toBeGreaterThan(0);
      await page.reload();
      await esperarMovimiento(page, motivo, 40_000);
    });

    test('tarjeta prestada guarda una deuda y no agrega un movimiento', async ({ page, vigilancia }) => {
      const descripcion = 'E2E prestada Tableta ' + width + ' ' + identificadorDeCorrida;
      const obligaciones = async () => {
        const respuesta = await page.request.get(apiUrl + '/api/v1/obligations');
        expect(respuesta.ok()).toBe(true);
        const cuerpo = await respuesta.json();
        return (Array.isArray(cuerpo) ? cuerpo : cuerpo.items) as { id: string; counterparty: { id: string } }[];
      };
      await ir(page, 'movements');
      const anteriores = new Set((await obligaciones()).map((o) => o.id));
      const personas = await (await page.request.get(apiUrl + '/api/v1/people')).json();
      const prestamista = personas.find((p: { id: string; displayName: string }) => p.displayName === nombres.persona);
      expect(prestamista).toBeTruthy();
      await atajo(page, 'n', 'g');
      const formulario = dialogo(page);
      await expect(page.locator('[data-slot=formulario-tableta]')).toBeVisible();
      await elegir(formulario, 'Tipo:', 'Compra con tarjeta prestada');
      await expect(formulario.locator('[data-slot=select-trigger][aria-label^="Cuenta o tarjeta"]')).toHaveCount(0);
      await formulario.locator('input[name=borrowedCardName]').fill('Visa sintetica ' + width);
      const resumen = await guardarMovimiento(page, vigilancia, {
        monto: 120_000,
        descripcion,
        selecciones: { '¿Quién te prestó la tarjeta?:': nombres.persona },
      });
      expect(resumen).toMatch(/loans/);
      expect(resumen).not.toMatch(/movements/);
      await page.reload();
      await expect
        .poll(async () =>
          (await obligaciones()).some((o) => !anteriores.has(o.id) && o.counterparty.id === prestamista.id),
        )
        .toBe(true);
      expect(await buscarMovimientos(page, descripcion)).toEqual([]);
    });
  });
}
