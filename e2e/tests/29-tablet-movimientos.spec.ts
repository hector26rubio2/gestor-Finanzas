import type { Page } from '@playwright/test';
import { analizarAxe } from '../support/auditoria';
import { expect, test } from '../support/fixtures';
import { ir, panelLateral } from '../support/ui';

const COLUMNA_OCULTA_DE_ENTRADA = 'Moneda / tasa';
const CABECERAS_DE_ESCRITORIO = [
  'Fecha',
  'Descripción',
  'Importe',
  'Cuenta o tarjeta',
  'Crédito o débito',
  'Entrada / salida',
  COLUMNA_OCULTA_DE_ENTRADA,
  'Cuotas / préstamo',
  'Responsabilidad',
  'Recurrencia',
];

const TABLETAS = [
  { nombre: 'tablet vertical', ancho: 768, alto: 1024, filasMinimas: 5 },
  { nombre: 'tablet horizontal', ancho: 1024, alto: 768, filasMinimas: 3 },
];

const filas = (page: Page) => page.locator('main [data-slot=fila-de-movimiento]');

async function abrirMovimientos(page: Page): Promise<void> {
  await ir(page, 'movements');
  await page.waitForLoadState('networkidle');
  await expect(filas(page).first()).toBeVisible();
}

const cabeceras = (page: Page): Promise<string[]> =>
  page
    .locator('main table thead th')
    .evaluateAll((celdas) =>
      celdas.filter((c) => (c as HTMLElement).offsetParent !== null).map((c) => (c.textContent ?? '').trim()),
    );

async function filasCompletamenteVisibles(page: Page): Promise<number> {
  return page.evaluate(() => {
    const arriba = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
    const abajo = window.innerHeight;
    return [...document.querySelectorAll('main [data-slot=fila-de-movimiento]')].filter((fila) => {
      const caja = fila.getBoundingClientRect();
      return caja.height > 0 && caja.top >= arriba - 1 && caja.bottom <= abajo + 1;
    }).length;
  });
}

for (const tableta of TABLETAS) {
  test.describe(`Movimientos en ${tableta.nombre} ${tableta.ancho}x${tableta.alto}`, () => {
    test.use({ viewport: { width: tableta.ancho, height: tableta.alto }, hasTouch: true });

    test.beforeEach(async ({ page }) => {
      await abrirMovimientos(page);
    });

    test(`TAB-01 sin scroll horizontal de la página`, async ({ page }) => {
      const medidas = await page.evaluate(() => ({
        paginaScroll: document.documentElement.scrollWidth,
        paginaVista: document.documentElement.clientWidth,
      }));
      expect(medidas.paginaScroll).toBeLessThanOrEqual(medidas.paginaVista);
    });

    test(`TAB-08 una descripción larga se trunca en la fila sin desbordar la página`, async ({ page }) => {
      const medidas = await page.evaluate(() => {
        const fila = document.querySelector('main [data-slot=fila-de-movimiento]')!;
        const titulo = fila.querySelector('[class*=truncate]');
        if (titulo) titulo.textContent = 'E2E compartida doble clic 1731400000000 con una descripción larga de prueba';
        const caja = fila.getBoundingClientRect();
        return {
          derecha: caja.right,
          paginaScroll: document.documentElement.scrollWidth,
          paginaVista: document.documentElement.clientWidth,
        };
      });
      expect(medidas.derecha).toBeLessThanOrEqual(tableta.ancho);
      expect(medidas.paginaScroll).toBeLessThanOrEqual(medidas.paginaVista);
    });

    test(`TAB-02 la lista usa filas con chips de filtro y no una tabla`, async ({ page }) => {
      await expect(page.locator('main table')).toHaveCount(0);
      await expect(page.locator('main [data-slot=fila-de-chips]')).toBeVisible();
      await expect(page.locator('main [data-slot=abrir-filtros]')).toBeVisible();
    });

    test(`TAB-03 caben al menos ${tableta.filasMinimas} filas a la vista`, async ({ page }) => {
      expect(await filasCompletamenteVisibles(page)).toBeGreaterThanOrEqual(tableta.filasMinimas);
    });

    test(`TAB-04 el detalle trae los datos que la fila no muestra`, async ({ page }) => {
      await filas(page).first().click();
      const detalle = panelLateral(page);
      for (const dato of ['Crédito o débito', 'Entrada / salida', 'Responsabilidad', 'Moneda original'])
        await expect(detalle.getByText(dato, { exact: true })).toBeVisible();
    });

    test(`TAB-05 el resumen del periodo muestra ingresos, gastos y neto sin cuadrícula de indicadores`, async ({
      page,
    }) => {
      const resumen = page.getByTestId('movimientos-kpis-resumen');
      await expect(resumen).toBeVisible();
      await expect(resumen.locator('dt')).toHaveCount(3);
      await expect(page.locator('fin-kpi-grid')).toHaveCount(0);
    });

    test(`TAB-06 axe sin fallos graves`, async ({ page }) => {
      const graves = (await analizarAxe(page)).filter((h) => h.impacto === 'serious' || h.impacto === 'critical');
      expect(graves).toEqual([]);
    });
  });
}

test.describe('Movimientos en escritorio 1280x800 (control)', () => {
  test.use({ viewport: { width: 1280, height: 800 }, hasTouch: true });

  test('TAB-07 conserva todas las cabeceras y la franja completa de KPI', async ({ page }) => {
    await ir(page, 'movements');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('main table tbody tr').first()).toBeVisible();
    expect(await cabeceras(page)).toEqual(CABECERAS_DE_ESCRITORIO.filter((c) => c !== COLUMNA_OCULTA_DE_ENTRADA));
    await page.getByRole('button', { name: 'Elegir columnas visibles' }).click();
    await page.getByRole('menuitemcheckbox', { name: COLUMNA_OCULTA_DE_ENTRADA }).click();
    await page.keyboard.press('Escape');
    await expect.poll(() => cabeceras(page)).toEqual(CABECERAS_DE_ESCRITORIO);
    await expect(page.locator('fin-kpi-grid')).toBeVisible();
    await expect(page.getByTestId('movimientos-kpis-resumen').getByRole('button')).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });
});
