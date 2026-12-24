import { analizarAxe } from '../support/auditoria';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test.describe('Movimientos Tableta horizontal: filtros, lista y detalle a la vez', () => {
  test.use({ viewport: { width: 1280, height: 800 }, hasTouch: true });

  test('los filtros y el detalle acompañan a la lista sin taparla', async ({ page }) => {
    await ir(page, 'movements');
    const vista = page.locator('[data-slot=movimientos-horizontal]');
    const filtros = vista.locator('[data-slot=zona-filtros]');
    const lista = vista.locator('[data-slot=zona-lista]');
    const detalle = vista.locator('[data-slot=zona-detalle]');
    await expect(filtros).toBeVisible();
    await expect(filtros.locator('fin-selector-periodo')).toBeVisible();
    const cajas = async () => Promise.all([filtros, lista, detalle].map(async (zona) => (await zona.boundingBox())!));
    const [izquierda, centro, derecha] = await cajas();
    expect(izquierda.x + izquierda.width).toBeLessThanOrEqual(centro.x);
    expect(centro.x + centro.width).toBeLessThanOrEqual(derecha.x);
    expect(derecha.x + derecha.width).toBeLessThanOrEqual(1280);
    expect(derecha.y + derecha.height).toBeLessThanOrEqual(800);

    const fila = lista.locator('[data-slot=fila-de-movimiento]').nth(1);
    const descripcion = (await fila.locator('span.font-semibold').first().innerText()).trim();
    await fila.tap();
    await expect(fila).toHaveAttribute('aria-selected', 'true');
    await expect(detalle.locator('[data-slot=concepto]')).toHaveText(descripcion);
    expect((await cajas())[1].width).toBeCloseTo(centro.width, 0);

    const abrirCategorias = lista.locator('[data-slot=ver-categorias-del-periodo]');
    await abrirCategorias.tap();
    const categorias = page.locator('[data-slot=panel-categorias-del-periodo]');
    await expect(categorias.locator('[data-slot=categorias-principales]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(categorias).toBeHidden();
    await expect(abrirCategorias).toBeFocused();
    expect((await analizarAxe(page)).filter((error) => ['serious', 'critical'].includes(error.impacto ?? ''))).toEqual(
      [],
    );
  });
});
