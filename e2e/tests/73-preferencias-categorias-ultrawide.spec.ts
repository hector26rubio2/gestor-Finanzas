import { identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { dialogo, ir } from '../support/ui';

test('Categorías: paginación independiente, scroll interno y selector de color en Ultrawide', async ({
  page,
  apiComo,
}) => {
  const api = await apiComo('superadmin');
  const longName =
    '000 Gasto de prueba con nombre largo para comprobar que no se recorta la categoría ' + identificadorDeCorrida;
  for (const type of [1, 2]) {
    for (let index = 0; index < 26; index++) {
      const name =
        type === 2 && index === 0
          ? longName
          : '001 ' +
            (type === 1 ? 'Ingreso' : 'Gasto') +
            ' para paginar ' +
            String(index).padStart(2, '0') +
            ' ' +
            identificadorDeCorrida;
      await api.exigir('POST', '/api/v1/categories', { name, type, color: '#123456', icon: 'tag' });
    }
  }

  await page.setViewportSize({ width: 2560, height: 840 });
  await ir(page, 'settings?section=categories');
  const gastos = page.getByRole('region', { name: 'Gastos', exact: true });
  const ingresos = page.getByRole('region', { name: 'Ingresos', exact: true });
  const filas = (region: typeof gastos) => region.locator('tbody tr');
  const siguiente = (region: typeof gastos) => region.getByRole('button', { name: 'Página siguiente' });

  await expect(filas(gastos)).toHaveCount(6);
  await expect(filas(ingresos)).toHaveCount(6);
  const filaLarga = () => filas(gastos).filter({ hasText: longName });
  await expect(filaLarga()).toHaveCount(1);
  await expect(filaLarga()).toContainText(longName);
  const disposicion = await Promise.all([gastos.boundingBox(), ingresos.boundingBox()]);
  expect(disposicion[0]!.x + disposicion[0]!.width).toBeLessThan(disposicion[1]!.x);
  expect(disposicion[0]!.y).toBeCloseTo(disposicion[1]!.y, 1);
  for (const width of [2560, 3440]) {
    await page.setViewportSize({ width, height: 1080 });
    const top = (region: typeof gastos, selector: string) =>
      region.locator(selector).evaluate((el) => el.getBoundingClientRect().top);
    await expect.poll(async () => Math.abs((await top(gastos, 'h3')) - (await top(ingresos, 'h3')))).toBeLessThan(0.05);
    await expect(filas(gastos)).toHaveCount(12);
    await expect(filas(ingresos)).toHaveCount(6);
    const cuerpo = '[data-slot="scroll-categorias"]';
    await expect
      .poll(async () => Math.abs((await top(gastos, cuerpo)) - (await top(ingresos, cuerpo))))
      .toBeLessThan(0.05);
  }
  await test
    .info()
    .attach('Categorías y límites Ultrawide', { body: await page.screenshot(), contentType: 'image/png' });

  await siguiente(gastos).click();
  await expect(gastos.locator('footer [aria-live]')).toContainText('13–24');
  await expect(ingresos.locator('footer [aria-live]')).toContainText('1–6');
  const tamanoDeGastos = gastos.getByRole('combobox', { name: /Filas por página/ });
  await tamanoDeGastos.click();
  await page.getByRole('option', { name: '24', exact: true }).click();
  await expect(filas(gastos)).toHaveCount(24);
  await expect(filas(ingresos)).toHaveCount(6);
  const scroll = gastos.locator('[data-slot="scroll-categorias"]');
  expect(await scroll.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  expect(await scroll.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expect(scroll.locator('td').first()).not.toHaveCSS('overflow', 'hidden');
  await scroll.focus();
  await page.keyboard.press('End');
  await expect.poll(() => scroll.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await siguiente(gastos).click();
  await expect(gastos.locator('footer [aria-live]')).toContainText('25');
  await expect.poll(() => scroll.evaluate((el) => el.scrollTop)).toBe(0);
  await gastos.getByRole('button', { name: 'Página anterior' }).click();

  const ajustarFilas = async (region: typeof gastos, tamano: number) => {
    const selector = region.getByRole('combobox', { name: /Filas por página/ });
    if (!(await selector.getAttribute('aria-label'))?.endsWith(': ' + tamano)) {
      await expect(page.getByRole('listbox')).toHaveCount(0);
      await selector.click();
      await page
        .getByRole('listbox')
        .getByRole('option', { name: String(tamano), exact: true })
        .click();
      await expect(page.getByRole('listbox')).toHaveCount(0);
    }
    await expect(filas(region)).toHaveCount(tamano);
  };
  const seccion = page.locator('[data-slot="seccion-abierta"]');
  for (const width of [2560, 3440]) {
    await page.setViewportSize({ width, height: 1080 });
    for (const tamano of [6, 12, 24]) {
      await ajustarFilas(gastos, tamano);
      await ajustarFilas(ingresos, tamano);
      expect(await seccion.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
  }
  await ajustarFilas(gastos, 6);
  await ajustarFilas(ingresos, 6);

  await gastos.getByRole('button', { name: 'Editar la categoría ' + longName }).click();
  const formulario = dialogo(page);
  const color = formulario.getByLabel('Color', { exact: true });
  await expect(color).toBeVisible();
  await expect(color).toHaveCSS('cursor', 'pointer');
  await formulario.getByLabel('Nombre', { exact: true }).focus();
  for (let tab = 0; tab < 10; tab++) {
    await page.keyboard.press('Tab');
    if (await color.evaluate((el) => el.ownerDocument.activeElement === el)) break;
  }
  await expect(color).toBeFocused();
  await color.fill('#345678');
  await formulario.locator('button[type=submit]').click();
  await expect(formulario).toBeHidden();
  await expect(filaLarga().locator('[style*=background]')).toHaveCSS('background-color', 'rgb(52, 86, 120)');

  await page.getByRole('button', { name: 'Nueva categoría' }).click();
  await expect(formulario.getByLabel('Color', { exact: true })).toHaveCSS('cursor', 'pointer');
});
