import { apiUrl, webUrl } from '../support/entorno';
import { expect, test, type Locator, type Page } from '../support/fixtures';
import { nombres } from '../support/semilla';
import { ir } from '../support/ui';

async function mostrarTooltip(
  page: Page,
  disparador: Locator,
  activar: 'hover' | 'focus',
  texto?: string | RegExp,
  zona?: Locator,
) {
  await expect(disparador).toBeVisible();
  await expect(disparador).not.toHaveAttribute('title');
  if (activar === 'hover') await (zona ?? disparador).hover();
  else await expect(disparador).toBeFocused();
  const tooltips = page.getByRole('tooltip');
  const tooltip = tooltips.and(page.locator('[data-state]:not([data-state=closed])'));
  await expect(tooltip).toHaveCount(1);
  await expect(tooltip).toBeVisible();
  if (texto) await expect(tooltip).toHaveText(texto);
  await expect(disparador).toHaveAttribute('aria-describedby', (await tooltip.getAttribute('id'))!);
  await page.keyboard.press('Escape');
  await expect(tooltips).toHaveCount(0);
  if (activar === 'hover') await page.mouse.move(0, 0);
}

test('Cuentas, Patrimonio y Reportes usan tooltip Spartan sin perder su acción o nombre', async ({ page }) => {
  test.skip(
    !/^finanzas_e2e_tooltips_finanzas_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
      [apiUrl, webUrl].some((url) => new URL(url).hostname !== 'localhost'),
    'Solo lee datos ficticios del carril local de tooltips',
  );

  await page.setViewportSize({ width: 820, height: 1080 });
  await ir(page, 'accounts');
  const cuenta = page.locator('[data-slot=seleccionar-tarjeta]').filter({ hasText: nombres.ahorros }).first();
  await mostrarTooltip(page, cuenta, 'hover', nombres.ahorros);
  await expect(cuenta).toHaveAccessibleName(new RegExp(nombres.ahorros));

  await cuenta.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await mostrarTooltip(page, cuenta, 'focus', nombres.ahorros);
  await expect(cuenta).toBeFocused();
  await cuenta.press('Enter');
  await expect(cuenta).toHaveAttribute('aria-pressed', 'true');

  const credito = page.locator('[data-slot=seleccionar-tarjeta]').filter({ hasText: nombres.tarjeta }).first();
  await credito.scrollIntoViewIfNeeded();
  await credito.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await mostrarTooltip(page, credito, 'focus', nombres.tarjeta);
  // El mismo tooltip del botón conserva los importes completos sin overlay doble.
  for (const slot of ['deuda-en-tarjeta', 'disponible-en-tarjeta']) {
    const cifra = credito.locator('[data-slot=' + slot + ']');
    const importe = (await cifra.innerText()).trim();
    const escapa = importe.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&');
    await mostrarTooltip(page, credito, 'hover', new RegExp('COP\\s+' + escapa), cifra);
    await expect(credito).toHaveAccessibleName(new RegExp(nombres.tarjeta));
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await ir(page, 'portfolio');
  const inversion = page
    .locator('app-portfolio-movil [data-slot=fila-de-inversion]')
    .filter({ hasText: nombres.inversion });
  await mostrarTooltip(page, inversion, 'hover', nombres.inversion);
  await expect(inversion).toHaveAccessibleName(new RegExp(nombres.inversion));

  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'reports?meses=1&mes=2024-02');
  const panel = page.locator('[data-slot=reportes-ultra]');
  await panel.getByRole('button', { name: 'Calendario y calidad', exact: true }).click();
  const dia = panel.locator('[data-slot=calendario-de-picos] [data-fecha="2024-02-05"]');
  await expect(dia).toBeVisible();
  const etiqueta = (await dia.getAttribute('aria-label'))!;
  expect(etiqueta).toContain('2024');
  // BrnTooltip ignora el foco programático; avanzar con Tab reproduce su uso real.
  await dia.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await mostrarTooltip(page, dia, 'focus', etiqueta.replace(/^5 /, ''));
  await expect(dia).toHaveAccessibleName(etiqueta);
  await dia.press('Enter');
  await expect(panel.getByRole('heading', { name: 'Movimientos del día' })).toBeVisible();
});
