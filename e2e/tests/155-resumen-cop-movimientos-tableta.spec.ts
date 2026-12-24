import { expect, test } from '../support/fixtures';
import { identificadorDeCorrida } from '../support/entorno';
import { nombres } from '../support/semilla';
import { atajo, esperarMovimiento, guardarMovimientoCompacto, ir } from '../support/ui';

test('Movimientos: el resumen vertical mantiene completos los importes COP largos', async ({ page, vigilancia }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await ir(page, 'movements');
  for (const [tipo, monto, categoria] of [
    ['i', 987_654_321, nombres.salario],
    ['g', 234_567_890, nombres.mercado],
  ] as const) {
    const descripcion = 'E2E resumen COP ' + tipo + ' ' + identificadorDeCorrida;
    await atajo(page, 'n', tipo);
    await page.locator('[data-tour=form-cuenta] [data-slot=select-trigger]').click();
    await page.getByRole('option', { name: nombres.ahorros, exact: false }).first().click();
    await guardarMovimientoCompacto(page, vigilancia, { monto, descripcion, categoria });
    await esperarMovimiento(page, descripcion, monto);
  }
  await ir(page, 'movements');
  const banda = page.locator('[data-slot=resumen-del-periodo]');
  const flujo = page.locator('[data-slot=flujo-de-cuentas]');
  await expect(banda).toBeVisible();
  const categorias = page.locator('[data-slot=ver-categorias-del-periodo]');
  const areaTactil = (await categorias.boundingBox())!;
  expect(areaTactil.height).toBeGreaterThanOrEqual(44);
  expect(areaTactil.width).toBeGreaterThanOrEqual(44);
  await expect(categorias).toHaveAccessibleName(/Categorías principales/i);
  await expect(flujo).toHaveAttribute('data-presentacion', 'compacta');
  for (const grupo of [banda, flujo]) {
    const cifras = grupo.locator('dd');
    await expect(cifras).toHaveCount(3);
    for (const [indice, cifra] of (await cifras.all()).entries()) {
      await expect(cifra).toHaveText(indice === 2 ? /\d{1,3}([.,]\d{3})+\s*$/ : /\d{3}[.,]\d{3}[.,]\d{3}/);
      const ajuste = await cifra.evaluate((el) => {
        const texto = document.createRange();
        texto.selectNodeContents(el);
        const caja = el.getBoundingClientRect();
        const r = [...texto.getClientRects()].filter((x) => x.width > 0);
        return {
          unaLinea: new Set(r.map((x) => Math.round(x.top))).size === 1,
          dentro: r.every((x) => x.left >= caja.left - 1 && x.right <= caja.right + 1),
          ceroRecorte: el.scrollWidth <= el.clientWidth + 1,
        };
      });
      expect(ajuste).toEqual({ unaLinea: true, dentro: true, ceroRecorte: true });
    }
  }
});
