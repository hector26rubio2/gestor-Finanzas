import type { Locator, Page } from '@playwright/test';
import { analizarAxe, desbordeHorizontal } from '../support/auditoria';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

async function objetivo(control: Locator, texto: string) {
  await expect(control).toBeVisible();
  const r = (await control.boundingBox())!;
  expect.soft(Math.min(r.width, r.height), texto).toBeGreaterThanOrEqual(44);
}
async function anchoUtil(page: Page, control?: Locator) {
  const doc = await desbordeHorizontal(page);
  expect.soft(doc.scroll).toBeLessThanOrEqual(doc.vista + 1);
  if (control) expect.soft(await control.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
}

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Movimientos Tableta: accesibilidad ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
    test('lista y filtros de semana y rango completos al tacto', async ({ page }) => {
      await ir(page, 'movements');
      const app = page.locator('[data-slot=movimientos-tableta]');
      await objetivo(app.locator('[data-slot=fila-de-movimiento]').first(), 'Fila de movimiento');
      const chip =
        width === 768
          ? app.locator('[data-slot=selector-periodo-chip]:visible').first()
          : app.locator('app-movimientos-filtros [data-slot=selector-periodo-chip]:visible').first();
      await objetivo(chip, 'Selector de periodo');
      await chip.tap();
      const periodo = page.locator('[data-slot=selector-periodo-panel]');
      const semana = periodo.getByRole('tab', { name: 'Semana', exact: true });
      await objetivo(semana, 'Pestaña Semana');
      await semana.tap();
      const anio = periodo.locator('[data-slot=selector-periodo-elegir-anio]').getByRole('combobox');
      await anio.tap();
      await page.getByRole('option', { name: '2023', exact: true }).tap();
      await periodo.locator('[data-slot=selector-periodo-mes-semana]').getByRole('combobox').tap();
      await page.getByRole('option', { name: /^julio$/i }).tap();
      const seleccion = periodo.locator('[data-slot=selector-periodo-semanas]').getByRole('button').first();
      await seleccion.tap();
      await expect(chip).toContainText(/Semana 26/);
      const rangoSemana = (await periodo.locator('[data-slot=selector-periodo-resumen]').innerText()).trim();
      expect(rangoSemana).not.toEqual('');
      await expect(chip).toContainText(rangoSemana);
      await anchoUtil(page, chip);
      const listo = periodo.getByRole('button', { name: 'Listo', exact: true });
      await listo.tap();
      await expect(periodo).toHaveCount(0);
      await expect(chip).toContainText(rangoSemana);
      await anchoUtil(page, chip);
      await chip.tap();
      await periodo.getByRole('tab', { name: 'Rango', exact: true }).tap();
      await expect(periodo.locator('app-selector-periodo-rango fin-date-field')).toHaveCount(2);
      await expect(chip).toContainText(rangoSemana);
      await expect(chip).not.toContainText(/Semana/);
      await listo.tap();
      await expect(periodo).toHaveCount(0);
      await expect(chip).toContainText(rangoSemana);
      await anchoUtil(page, chip);
    });

    test('inspector conserva foco, contraste y ancho en vista de lectura', async ({ page }) => {
      await ir(page, 'movements');
      const fila = page.locator('[data-slot=movimientos-tableta] [data-slot=fila-de-movimiento]').first();
      await expect(fila).toBeVisible();
      const anchoFilaInicial = (await fila.boundingBox())!.width;
      await fila.focus();
      await page.keyboard.press('Enter');
      const panel =
        width === 1024
          ? page.locator('[data-slot=zona-detalle]')
          : page.locator('[data-slot=panel-lateral]').filter({ has: page.locator('app-movimientos-detalle') });
      await expect(panel).toBeVisible();
      if (width === 768) {
        await expect.poll(() => panel.evaluate((el) => el.contains(document.activeElement))).toBe(true);
      }
      const contenido = panel.locator('app-movimientos-detalle');
      await expect(contenido).toBeVisible();
      if (width === 768) await objetivo(panel.locator('[data-slot=cerrar-detalle]'), 'Cerrar detalle');
      await anchoUtil(page, contenido);
      await expect(contenido.locator('h2,h3').first()).toBeVisible();
      const rect = (await panel.boundingBox())!;
      expect.soft(rect.x).toBeGreaterThanOrEqual(0);
      expect.soft(rect.x + rect.width).toBeLessThanOrEqual(width + 1);
      if (width === 1024) {
        const lista = (await fila.boundingBox())!;
        expect.soft(lista.width).toBeCloseTo(anchoFilaInicial, 0);
      }
      for (const tema of ['light', 'dark']) {
        await page.evaluate((nombre) => (document.documentElement.dataset.theme = nombre), tema);
        const graves = (await analizarAxe(page)).filter((h) => h.impacto === 'serious' || h.impacto === 'critical');
        expect.soft(graves, 'axe en ' + tema).toEqual([]);
      }
      if (width === 768) {
        await page.keyboard.press('Escape');
        await expect(panel).toHaveCount(0);
        await expect(page.locator('[data-slot=movimientos-tableta] [role=listbox]').first()).toBeFocused();
      }
      await anchoUtil(page);
    });
  });
}
