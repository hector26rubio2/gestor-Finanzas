import type { Page } from '@playwright/test';
import { analizarAxe } from '../support/auditoria';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

const CABECERAS_DE_ESCRITORIO = ['Fecha', 'Descripción', 'Cuenta o tarjeta', 'Estado', 'Importe'];

const TABLETAS = [
  { nombre: 'tablet vertical', ancho: 768, alto: 1024, filasMinimas: 5 },
  { nombre: 'tablet horizontal', ancho: 1024, alto: 768, filasMinimas: 3 },
];

const filas = (page: Page) => page.locator('main tr:has([data-slot=abrir-fila-movimiento-tableta])');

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
    const scroll = document.querySelector('[data-testid=table-scroll]')?.getBoundingClientRect();
    const arriba = Math.max(document.querySelector('header')?.getBoundingClientRect().bottom ?? 0, scroll?.top ?? 0);
    const abajo = Math.min(window.innerHeight, scroll?.bottom ?? window.innerHeight);
    return [...document.querySelectorAll('main tr:has([data-slot=abrir-fila-movimiento-tableta])')].filter((fila) => {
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
        const fila = document.querySelector('main tr:has([data-slot=abrir-fila-movimiento-tableta])')!;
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

    test(`TAB-02 usa la tabla estándar con filtros accesibles`, async ({ page }) => {
      await expect(page.locator('main [data-slot=tabla-movimientos-estandar] table')).toBeVisible();
      const filtros = page.locator('[data-slot=barra-de-filtros]');
      await expect(filtros).toBeVisible();
      await expect(filtros.locator('[data-slot=abrir-filtros]').first()).toBeVisible();
    });

    test(`TAB-03 caben al menos ${tableta.filasMinimas} filas a la vista`, async ({ page }) => {
      if (tableta.ancho === 768) {
        const posicionesDeFiltros = await page
          .locator('[data-slot=segmentados] fin-segmented, [data-slot=periodo-rapido-tableta]')
          .evaluateAll((filtros) =>
            filtros.map((filtro) => {
              const caja = filtro.getBoundingClientRect();
              return caja.top + caja.height / 2;
            }),
          );
        expect(posicionesDeFiltros).toHaveLength(2);
        expect(Math.max(...posicionesDeFiltros) - Math.min(...posicionesDeFiltros)).toBeLessThanOrEqual(2);
      }
      expect(await filasCompletamenteVisibles(page)).toBeGreaterThanOrEqual(tableta.filasMinimas);
    });

    test(`TAB-04 el detalle trae los datos que la fila no muestra`, async ({ page }) => {
      await filas(page).first().click();
      const detalle = page.locator('main app-movimientos-detalle:visible');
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

  test('TAB-07 muestra las columnas principales, el detalle y los indicadores desplegables', async ({ page }) => {
    await ir(page, 'movements');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('main table tbody:not([data-slot=encabezado-de-grupo]) tr').first()).toBeVisible();
    expect(await cabeceras(page)).toEqual(CABECERAS_DE_ESCRITORIO);
    const resumen = page.getByTestId('movimientos-kpis-resumen');
    await resumen.getByRole('button', { name: 'Ver todos los indicadores' }).click();
    await expect(page.locator('[data-slot=indicadores-escritorio]')).toBeVisible();
    await expect(resumen.getByRole('button', { name: 'Ocultar indicadores' })).toHaveAttribute('aria-expanded', 'true');
    await page.locator('main table tbody:not([data-slot=encabezado-de-grupo]) tr').first().click();
    for (const dato of ['Crédito o débito', 'Entrada / salida', 'Responsabilidad', 'Moneda original'])
      await expect(page.locator('[data-superficie=inspector]').getByText(dato, { exact: true })).toBeVisible();
  });
});
