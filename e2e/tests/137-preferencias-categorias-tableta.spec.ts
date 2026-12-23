import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Categorías y límites en Tableta ocupa el panel con un solo scroll en ambas orientaciones', async ({
  page,
  apiComo,
}) => {
  const api = await apiComo('superadmin');
  for (const type of [1, 2]) {
    for (let index = 0; index < 26; index++) {
      await api.exigir('POST', '/api/v1/categories', {
        name: '000 ' + (type === 1 ? 'Ingreso' : 'Gasto') + ' de tableta ' + String(index).padStart(2, '0'),
        type,
        color: '#123456',
        icon: 'tag',
      });
    }
  }

  for (const [width, height] of [
    [768, 1024],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await ir(page, 'settings?section=categories');
    const panel = page.locator('app-seccion-de-categorias[data-ajuste-tableta]');
    const secciones = panel.locator('fin-segmented');
    const tabla = panel.locator('fin-tabla-paginada-de-categorias:visible');
    const filas = tabla.locator('tbody tr');
    const scroll = tabla.locator('[data-slot="scroll-categorias"]');
    const cantidad = tabla.getByRole('combobox', { name: /Filas por página/ });

    await expect(panel.locator('.tarjeta-de-categorias')).toHaveCount(0);
    await expect(panel.getByRole('button', { name: 'Nueva categoría' })).toBeVisible();
    await expect(filas).toHaveCount(6);
    await expect(
      filas.filter({ hasText: '000 Gasto de tableta 02' }).getByRole('button', { name: /Fijar límite/ }),
    ).toBeVisible();

    await cantidad.click();
    await page.getByRole('option', { name: '24', exact: true }).click();
    await expect(filas).toHaveCount(24);
    const geometria = await scroll.evaluate((el) => {
      const ancestros = [];
      for (let padre = el.parentElement; padre; padre = padre.parentElement) {
        const overflow = getComputedStyle(padre).overflowY;
        if ((overflow === 'auto' || overflow === 'scroll') && padre.scrollHeight > padre.clientHeight + 1) {
          ancestros.push(padre.getAttribute('data-slot') ?? padre.tagName);
        }
      }
      return {
        ancestros,
        alto: el.clientHeight,
        desborde: el.scrollHeight > el.clientHeight,
        desbordeHorizontal: el.scrollWidth > el.clientWidth + 1,
      };
    });
    expect(geometria.ancestros).toEqual([]);
    expect(geometria.alto).toBeGreaterThan(140);
    expect(geometria.desborde).toBe(true);
    expect(geometria.desbordeHorizontal).toBe(false);

    const pie = tabla.locator('footer');
    const posicion = await pie.boundingBox();
    expect(posicion!.y + posicion!.height).toBeLessThanOrEqual(height);
    await scroll.focus();
    await page.keyboard.press('End');
    await expect.poll(() => scroll.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect(await pie.boundingBox()).toEqual(posicion);
    await tabla.getByRole('button', { name: 'Página siguiente' }).click();
    await expect(pie.locator('[aria-live]')).toContainText('25');
    await expect.poll(() => scroll.evaluate((el) => el.scrollTop)).toBe(0);

    await secciones.getByText('Ingresos', { exact: true }).click();
    await expect(filas).toHaveCount(6);
    await expect(filas.first()).toContainText('Ingreso de tableta');
    await secciones.getByText('Gastos', { exact: true }).click();
    await expect(pie.locator('[aria-live]')).toContainText('25');
  }
});
