import { analizarAxe } from '../support/auditoria';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test.describe('Movimientos Tableta: filtros arriba y detalle superpuesto', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  test('la lista conserva su ancho y el detalle abre y cierra como panel accesible', async ({ page }) => {
    await ir(page, 'movements');
    const vista = page.locator('[data-slot=movimientos-horizontal]');
    const lista = vista.locator('[data-slot=zona-lista]');
    const filtros = vista.locator('[data-slot=abrir-filtros]');
    const detalle = vista.getByRole('dialog');
    await expect(vista.locator('[data-slot=zona-riel]')).toHaveCount(0);
    await expect(vista.locator('[data-slot=zona-filtros]')).toHaveCount(0);
    const marco = (await vista.boundingBox())!;
    const anchoInicial = (await lista.boundingBox())!.width;
    expect(Math.abs(anchoInicial - marco.width)).toBeLessThanOrEqual(2);
    await expect(detalle).toHaveCount(0);
    const resumen = vista.locator('[data-slot=tableta-resumen-del-periodo]');
    await expect(resumen).toBeVisible();
    const titulo = (await resumen.getByRole('heading').first().boundingBox())!;
    const accion = (await resumen.locator('[data-slot=ver-categorias-del-periodo]').boundingBox())!;
    const piso = (await resumen.boundingBox())!;
    expect(titulo.x - piso.x).toBeLessThanOrEqual(16);
    expect(piso.x + piso.width - accion.x - accion.width).toBeLessThanOrEqual(16);
    expect(Math.abs(titulo.y + titulo.height / 2 - accion.y - accion.height / 2)).toBeLessThanOrEqual(2);
    expect(accion.height).toBeGreaterThanOrEqual(44);
    const pastilla = (await resumen.locator('[data-slot=categorias-del-periodo-visual]').boundingBox())!;
    expect(accion.width).toBeGreaterThanOrEqual(44);
    expect(pastilla.height).toBeLessThanOrEqual(29);
    expect(pastilla.height).toBeLessThan(accion.height);
    expect((await resumen.locator('dl').boundingBox())!.y).toBeGreaterThanOrEqual(accion.y + accion.height - 1);
    expect((await resumen.locator('dl').boundingBox())!.height).toBeLessThanOrEqual(45);
    const montos = resumen.locator('dd');
    await expect(montos).toHaveCount(3);
    const cajas = await montos.evaluateAll((nodos) =>
      nodos.map((nodo) => {
        const caja = nodo.getBoundingClientRect();
        return { x: caja.x, y: caja.y };
      }),
    );
    expect(Math.max(...cajas.map((caja) => caja.y)) - Math.min(...cajas.map((caja) => caja.y))).toBeLessThanOrEqual(2);
    expect(cajas[0].x).toBeLessThan(cajas[1].x);
    expect(cajas[1].x).toBeLessThan(cajas[2].x);
    const paresEnLinea = await resumen.locator('dl > div').evaluateAll((celdas) =>
      celdas.map((celda) => {
        const etiqueta = celda.querySelector('dt')!.getBoundingClientRect();
        const valor = celda.querySelector('dd') as HTMLElement;
        const rango = document.createRange();
        rango.selectNodeContents(valor);
        const cifra = rango.getBoundingClientRect();
        return (
          etiqueta.right < cifra.left &&
          etiqueta.bottom > cifra.top &&
          cifra.bottom > etiqueta.top &&
          cifra.right <= celda.getBoundingClientRect().right
        );
      }),
    );
    expect(paresEnLinea).toEqual([true, true, true]);
    await resumen.locator('[data-slot=ver-categorias-del-periodo]').tap();
    const categorias = page.locator('[data-slot=panel-categorias-del-periodo]');
    await expect(categorias.locator('[data-slot=categorias-principales]')).toBeVisible();
    const dialogoCategorias = page
      .getByRole('dialog')
      .filter({ has: page.locator('[data-slot=panel-categorias-del-periodo]') })
      .or(categorias.and(page.getByRole('dialog')));
    await expect(dialogoCategorias).toHaveCount(1);
    await expect
      .poll(async () => {
        const caja = (await dialogoCategorias.boundingBox())!;
        return Math.abs(caja.x + caja.width - 1024);
      })
      .toBeLessThanOrEqual(1);
    expect(Math.abs((await lista.boundingBox())!.width - anchoInicial)).toBeLessThanOrEqual(2);
    await page.keyboard.press('Escape');
    await expect(categorias).toBeHidden();
    await expect(resumen.locator('[data-slot=ver-categorias-del-periodo]')).toBeFocused();
    await filtros.tap();
    await expect(page.locator('app-movimientos-filtros')).toBeVisible();
    await expect(page.locator('app-movimientos-filtros fin-selector-periodo')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('app-movimientos-filtros')).toBeHidden();

    const tabla = vista.locator('[data-slot=tabla-movimientos-estandar]');
    await expect(tabla.locator('[data-testid=table-scroll]')).toBeVisible();
    const fila = tabla.locator('table tr:has([data-slot=abrir-fila-movimiento-tableta])').first();
    const abrir = fila.locator('[data-slot=abrir-fila-movimiento-tableta]');
    const antes = (await fila.boundingBox())!;
    await abrir.tap();
    await expect(detalle).toBeVisible();
    await expect(detalle.getByRole('complementary')).toBeFocused();
    const panel = (await detalle.boundingBox())!;
    expect(Math.abs(panel.x + panel.width - 1024)).toBeLessThanOrEqual(1);
    expect(panel.y).toBeGreaterThanOrEqual(0);
    expect(panel.y + panel.height).toBeLessThanOrEqual(768);
    expect(Math.abs((await lista.boundingBox())!.width - anchoInicial)).toBeLessThanOrEqual(2);
    expect(Math.abs((await fila.boundingBox())!.width - antes.width)).toBeLessThanOrEqual(2);
    expect((await analizarAxe(page)).filter((error) => ['serious', 'critical'].includes(error.impacto ?? ''))).toEqual(
      [],
    );
    await page.keyboard.press('Escape');
    await expect(detalle).toBeHidden();
    await expect(abrir).toBeFocused();
    await abrir.tap();
    await expect(detalle).toBeVisible();
    await detalle.locator('[data-slot=cerrar-detalle]').tap();
    await expect(detalle).toBeHidden();
    await expect(abrir).toBeFocused();
    await abrir.tap();
    await vista.locator('[data-slot=velo-del-panel]').tap({ position: { x: 25, y: 100 } });
    await expect(detalle).toBeHidden();
  });
});
