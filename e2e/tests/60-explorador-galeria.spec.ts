import { VISUALES } from '../../src/app/shared/graficas/catalogo';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Explorador ofrece un ejemplo por tipo y mantiene el foco visible del buscador', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 2560, height: 1080 });
  const ahora = new Date();
  const items = Array.from({ length: 60 }, (_, i) => {
    const fecha = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth() - 1 - Math.floor(i / 10), 1 + (i % 15)))
      .toISOString()
      .slice(0, 10);
    const entrada = i % 5 === 0;
    const importe = String(25000 + i * 1100);
    const categoria = i % 2 === 0 ? 'Mercado' : 'Transporte';
    const cat = i % 2 === 0 ? '67ca050f-cc0f-4e5a-9924-8863cc23a734' : '67ca050f-cc0f-4e5a-9924-8863cc23a735';
    const cuenta = ['77ca050f-cc0f-4e5a-9924-8863cc23a731', '77ca050f-cc0f-4e5a-9924-8863cc23a732'][i % 2];
    const persona = ['87ca050f-cc0f-4e5a-9924-8863cc23a731', '87ca050f-cc0f-4e5a-9924-8863cc23a732'][i % 2];
    return {
      id: '67ca050f-cc0f-4e5a-9924-' + String(i + 1).padStart(12, '0'),
      date: fecha,
      kind: entrada ? 1 : 2,
      effect: entrada ? 1 : 2,
      flow: entrada ? 1 : 2,
      amount: {
        original: { amount: importe, currency: 'COP' },
        base: { amount: importe, currency: 'COP' },
        rate: '1',
        rateAsOf: fecha,
      },
      links: { category: cat, account: cuenta, counterparty: persona },
      linkNames: {
        category: { id: cat, name: categoria },
        account: { id: cuenta, name: i % 2 ? 'Caja' : 'Banco' },
        counterparty: { id: persona, name: i % 2 ? 'Ana' : 'Luis' },
      },
      origin: 0,
      description: 'Ejemplo de movimiento ' + i,
      createdAt: fecha + 'T12:00:00Z',
      reversalOf: null,
      reversedBy: null,
      purchaseApr: null,
    };
  });
  await page.route('**/api/v1/movements/search', (route) =>
    route.fulfill({ json: { items, page: 1, size: 100, total: items.length, totalPages: 1, hasNext: false } }),
  );
  await ir(page, 'reports');
  await page.getByRole('tab', { name: 'Explorador' }).click();
  const tarjetas = page.locator('app-tarjetas-del-explorador article[data-tipo-de-grafica]');
  await expect(tarjetas).toHaveCount(6);
  const buscar = page.locator('[data-slot="explorador-busqueda"]');
  await buscar.focus();
  await expect(buscar).toHaveCSS('outline-offset', '-2px');
  await expect(buscar).toHaveCSS('outline-style', 'solid');

  const vistas = page.getByRole('combobox', { name: /Mis reportes/ });
  await vistas.click();
  await page.getByRole('option', { name: /Ejemplos de todas las gráficas/ }).click();
  await expect(tarjetas).toHaveCount(VISUALES.length);
  await expect(tarjetas.getByRole('heading', { name: 'Matriz de impacto y variabilidad', exact: true })).toHaveCount(1);
  const tipos = await tarjetas.evaluateAll((filas) => filas.map((fila) => fila.getAttribute('data-tipo-de-grafica')));
  expect(new Set(tipos).size).toBe(VISUALES.length);
  expect(tipos).toContain('historicalDistribution');
  expect(tipos).toContain('spendingCorrelation');
  for (const tipo of tipos) {
    const tarjeta = page.locator('article[data-tipo-de-grafica="' + tipo + '"]');
    await tarjeta.scrollIntoViewIfNeeded();
    await expect(tarjeta.locator('fin-chart canvas, fin-chart svg').first()).toBeVisible();
  }
  await vistas.click();
  await page.getByRole('option', { name: /Gasto e impacto por categoría/ }).click();
  await expect(tarjetas).toHaveCount(3);
  await expect(tarjetas.getByRole('heading', { name: 'Matriz de impacto y variabilidad', exact: true })).toBeVisible();
  await vistas.click();
  await page.getByRole('option', { name: /Explorador libre/ }).click();
  await expect(tarjetas).toHaveCount(6);
});
