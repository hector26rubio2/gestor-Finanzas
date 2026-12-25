import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Categorías y límites en Tableta pagina y desplaza por dentro en ambas orientaciones', async ({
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
    const panel = page.locator('app-seccion-de-categorias');
    const tabla = panel.getByRole('region', { name: 'Gastos', exact: true });
    const filas = tabla.locator('tbody tr');
    const scroll = tabla.locator('[data-slot="scroll-categorias"]');
    const cantidad = tabla.getByRole('combobox', { name: /Filas por página/ });

    await expect(panel.getByRole('button', { name: 'Nueva categoría' })).toBeVisible();
    await expect(filas).toHaveCount(6);
    await expect(
      filas.filter({ hasText: '000 Gasto de tableta 02' }).getByRole('button', { name: /Fijar límite/ }),
    ).toBeVisible();

    await cantidad.click();
    await page.getByRole('option', { name: '24', exact: true }).click();
    await expect(filas).toHaveCount(24);
    const geometria = await scroll.evaluate((el) => {
      return {
        alto: el.clientHeight,
        desborde: el.scrollHeight > el.clientHeight,
        desbordeHorizontal: el.scrollWidth > el.clientWidth + 1,
      };
    });
    expect(geometria.alto).toBeGreaterThan(140);
    expect(geometria.desborde).toBe(true);
    expect(geometria.desbordeHorizontal).toBe(false);

    const pie = tabla.locator('footer');
    await scroll.focus();
    await page.keyboard.press('End');
    await expect.poll(() => scroll.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(1);
    await tabla.getByRole('button', { name: 'Página siguiente' }).click();
    await expect(pie.locator('[aria-live]')).toContainText('25');
    await expect.poll(() => scroll.evaluate((el) => el.scrollTop)).toBe(0);

    const ingresos = panel.getByRole('region', { name: 'Ingresos', exact: true });
    await expect(ingresos.locator('tbody tr')).toHaveCount(6);
    await expect(ingresos.locator('tbody tr').first()).toContainText('Ingreso de tableta');
    await expect(pie.locator('[aria-live]')).toContainText('25');
  }
});
