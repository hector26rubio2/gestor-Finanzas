import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Tutorial de Reportes abre Explorador y señala el botón de filtros plegados', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'settings?section=tutorial');
  const catalogo = page.getByTestId('lista-amplia-de-tutoriales');
  await catalogo.locator('[data-guia="reportes-explorador"]').getByRole('button').click();
  await page.getByTestId('detalle-amplio-de-tutorial').getByRole('button', { name: 'Empezar' }).click();
  await expect(page).toHaveURL(/\/reports\?vista=explorer/);
  await expect(page.getByRole('tab', { name: 'Explorador' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.driver-popover-title')).toHaveText('Filtros del reporte');
  await expect(page.locator('summary[data-tour="explorador-filtros"]')).toHaveClass(/driver-active-element/);
});

test('Tutorial de deudas despliega solo los controles de simulación necesarios', async ({ page, vigilancia }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'settings?section=tutorial');
  const catalogo = page.getByTestId('lista-amplia-de-tutoriales');
  await catalogo.locator('[data-guia="planificacion-deudas"]').getByRole('button').click();
  const marca = vigilancia.marca();
  await page.getByTestId('detalle-amplio-de-tutorial').getByRole('button', { name: 'Empezar' }).click();
  const popover = page.locator('.driver-popover');
  for (const tour of [
    'planificacion-pestanas',
    'planificacion-parametros',
    'planificacion-agregar-deuda',
    'planificacion-abono',
    'planificacion-cambio-tasa',
    'planificacion-flujo-ingreso',
    'planificacion-flujo-gasto',
  ]) {
    await expect(page.locator(`[data-tour="${tour}"].driver-active-element`)).toBeVisible();
    await popover.getByRole('button', { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await expect(popover).toHaveCount(0);
  await expect(page.locator('button[data-tour="planificacion-abrir-deudas"]')).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  expect(
    vigilancia.exitosasDesde(
      marca,
      /^(POST|PUT|PATCH|DELETE) \/api\/v1\/(planning|obligations|movements\b(?!\/search))/,
    ),
  ).toEqual([]);
});
