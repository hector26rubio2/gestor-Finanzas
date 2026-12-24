import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

for (const [width, height, superficie] of [
  [390, 844, 'hoja'],
  [768, 1024, 'dialogo'],
  [1024, 768, 'dialogo'],
  [1440, 900, 'dialogo'],
  [2560, 1080, 'dialogo'],
] as const) {
  test.describe('Pestañas del encabezado de Nuevo movimiento ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 1280 });

    test('Gasto e Ingreso son pestañas fijas y cambian el mismo formulario', async ({ page }) => {
      await ir(page, 'movements');
      const nuevo = page.locator('[data-tour=nuevo-movimiento]').filter({ visible: true }).first();
      if (await nuevo.isVisible()) {
        await nuevo.click();
      } else {
        await page.locator('body').press('n');
        await page.locator('body').press('g');
      }
      const pestañas = page.locator('[data-slot=pestanas-tipo-movimiento]');
      const panel = page.locator('[data-superficie=' + superficie + ']').filter({ has: pestañas });
      await expect(panel).toBeVisible();
      const gasto = panel.getByRole('tab', { name: 'Gasto', exact: true });
      const ingreso = panel.getByRole('tab', { name: 'Ingreso', exact: true });
      await expect(gasto).toBeVisible();
      await expect(ingreso).toBeVisible();
      expect(await pestañas.evaluate((el) => el.closest('[data-form-body], [data-slot=cuerpo-de-hoja]') === null)).toBe(
        true,
      );

      // Mide todos los elementos en el mismo frame: leerlos uno a uno durante la
      // transición de apertura mezclaba coordenadas de distintos fotogramas.
      const medir = () =>
        pestañas.evaluate((el) => {
          const superficie = el.closest('[data-superficie]');
          const lista = el.querySelector('[role=tablist]');
          const formulario = superficie?.querySelector('form');
          const [tabGasto, tabIngreso] = Array.from(el.querySelectorAll('[role=tab]'));
          if (!lista || !formulario || !tabGasto || !tabIngreso) return null;
          const caja = (nodo: Element) => {
            const { x, y, width, height } = nodo.getBoundingClientRect();
            return { x, y, width, height };
          };
          const interior = (nodo: Element) => {
            const { x, y, width, height } = caja(nodo);
            const margen = Number.parseFloat(getComputedStyle(nodo).paddingLeft);
            return { x: x + margen, y, width: width - margen * 2, height };
          };
          return {
            lista: interior(lista),
            formulario: caja(formulario),
            gasto: caja(tabGasto),
            ingreso: caja(tabIngreso),
            alineaciones: [tabGasto, tabIngreso].map((tab) => getComputedStyle(tab).justifyContent),
          };
        });
      let altoInicial = 0;
      await expect
        .poll(async () => {
          const cajas = await medir();
          if (!cajas) return ['faltan elementos del encabezado'];
          const { lista, formulario, gasto: izquierda, ingreso: derecha, alineaciones } = cajas;
          const errores: string[] = [];
          const cerca = (nombre: string, a: number, b: number, tolerancia = 1) => {
            if (Math.abs(a - b) >= tolerancia) errores.push(nombre + ': ' + a + ' / ' + b);
          };
          cerca('misma fila', izquierda.y, derecha.y);
          cerca('ancho útil del formulario', lista.width, formulario.width, 17);
          cerca('mitades iguales', izquierda.width, derecha.width);
          cerca('cubren la lista', izquierda.width + derecha.width, lista.width);
          cerca('inicio izquierdo', izquierda.x, lista.x);
          cerca('final derecho', derecha.x + derecha.width, lista.x + lista.width);
          if (alineaciones.some((alineacion) => alineacion !== 'center')) errores.push('texto sin centrar');
          if (izquierda.height < 43.5 || derecha.height < 43.5) {
            errores.push('altura táctil: ' + izquierda.height + ' / ' + derecha.height);
          }
          if (!errores.length) altoInicial = lista.height;
          return errores;
        })
        .toEqual([]);
      await gasto.click();
      await expect(gasto).toHaveAttribute('aria-selected', 'true');
      const tipo = panel.locator('[data-tour=form-operacion]').getByRole('combobox');
      await expect(tipo).toBeVisible();
      await gasto.press('ArrowRight');
      await expect(ingreso).toBeFocused();
      await ingreso.press('Enter');
      await expect(ingreso).toHaveAttribute('aria-selected', 'true');
      await expect.poll(async () => Math.abs(((await medir())?.lista.height ?? 0) - altoInicial)).toBeLessThan(1);
      await expect(gasto).toHaveAttribute('aria-selected', 'false');
      await expect(tipo).toBeVisible();
      await expect(panel.locator('form')).toHaveCount(1);
    });
  });
}
