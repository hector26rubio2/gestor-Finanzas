import type { Locator, Page } from '@playwright/test';
import { analizarAxe } from '../support/auditoria';
import { identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { nombres } from '../support/semilla';
import { atajo, buscarMovimientos, esperarMovimiento, guardarMovimientoCompacto, ir } from '../support/ui';

const corrida = identificadorDeCorrida;

const filas = (page: Page): Locator => page.locator('main [data-slot=fila-de-movimiento]');
const filasDeTabla = (page: Page): Locator => page.locator('main table tbody:not([data-slot=encabezado-de-grupo]) tr');
const detalle = (page: Page): Locator => page.locator('main [data-slot=zona-detalle]');
const botonDeFilaDeTabla = (page: Page, indice: number): Locator =>
  filasDeTabla(page)
    .nth(indice)
    .getByRole('button', { name: /Ver detalle/ })
    .first();
const anchoDeLaLista = async (page: Page): Promise<number> => (await filas(page).first().boundingBox())!.width;

async function abrirMovimientos(page: Page): Promise<void> {
  await ir(page, 'movements');
  await page.waitForLoadState('networkidle');
  await expect(filas(page).first()).toBeVisible();
}

async function abrirMovimientosEnTabla(page: Page): Promise<void> {
  await ir(page, 'movements');
  await page.waitForLoadState('networkidle');
  await expect(filasDeTabla(page).first()).toBeVisible();
}

async function sinScrollHorizontal(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const tabla = document.querySelector('[data-slot=lista-desplazable], [data-testid=table-scroll]');
        return {
          pagina: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          tabla: tabla ? tabla.scrollWidth - tabla.clientWidth : 0,
        };
      }),
    )
    .toEqual({ pagina: 0, tabla: 0 });
}

test.describe('Lista y detalle en tablet horizontal 1024x768', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await abrirMovimientos(page);
  });

  test('LYD-01 el detalle vive al lado de la lista sin cambiarle el ancho', async ({ page }) => {
    const ancho = await anchoDeLaLista(page);
    await filas(page).nth(0).tap();
    await expect(detalle(page)).toBeVisible();
    const lista = (await filas(page).first().boundingBox())!;
    const panel = (await detalle(page).boundingBox())!;
    expect(lista.x + lista.width).toBeLessThanOrEqual(panel.x);
    expect(panel.x + panel.width).toBeLessThanOrEqual(1024);
    expect(panel.y + panel.height).toBeLessThanOrEqual(768);
    expect(lista.width).toBeCloseTo(ancho, 0);
    await sinScrollHorizontal(page);
  });

  test('LYD-02 elegir otra fila cambia el detalle sin navegar', async ({ page }) => {
    await filas(page).nth(0).tap();
    const antes = await detalle(page).innerText();
    const ruta = page.url();
    await filas(page).nth(2).tap();
    await expect.poll(() => detalle(page).innerText()).not.toBe(antes);
    expect(page.url()).toBe(ruta);
    await expect(page.locator('main [data-slot=fila-de-movimiento][aria-current=true]')).toHaveCount(1);
    await expect(filas(page).nth(2)).toHaveAttribute('aria-current', 'true');
  });

  test('LYD-04 las flechas recorren la lista y el detalle las sigue', async ({ page }) => {
    await filas(page).nth(0).tap();
    const antes = await detalle(page).innerText();
    await page.locator('main [role=listbox]').first().press('ArrowDown');
    await expect(filas(page).nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => detalle(page).innerText()).not.toBe(antes);
  });

  test('LYD-05 axe sin fallos graves con el detalle abierto', async ({ page }) => {
    await filas(page).nth(0).tap();
    await expect(detalle(page)).toBeVisible();
    const graves = (await analizarAxe(page)).filter((h) => h.impacto === 'serious' || h.impacto === 'critical');
    expect(graves).toEqual([]);
  });

  test('LYD-06 Reversar desde el panel acoplado revierte el movimiento', async ({ page, vigilancia }) => {
    const descripcion = `E2E lista y detalle reversar ${corrida}`;
    await atajo(page, 'n', 'g');
    await guardarMovimientoCompacto(page, vigilancia, {
      monto: 23_000,
      descripcion,
      categoria: nombres.mercado,
    });
    await esperarMovimiento(page, descripcion, 23_000);

    const buscador = page.locator('main input[type=search], main input[placeholder*="Buscar"]').first();
    await buscador.fill(descripcion);
    await buscador.press('Enter');
    await expect(filas(page).filter({ hasText: descripcion })).toHaveCount(1);
    await filas(page).nth(0).tap();
    await expect(detalle(page)).toBeVisible();
    const reversar = detalle(page).getByRole('button', { name: 'Reversar', exact: true });
    await expect(reversar).toBeVisible();
    expect((await reversar.boundingBox())!.height).toBeGreaterThanOrEqual(44);

    const marca = vigilancia.marca();
    await reversar.tap();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Reversar movimiento' }).tap();
    await expect.poll(() => vigilancia.exitosasDesde(marca, /POST .*reversal/).length).toBe(1);
    await expect.poll(async () => (await buscarMovimientos(page, descripcion)).some((m) => m.reversedBy)).toBe(true);
  });
});

test.describe('Detalle superpuesto en tablet vertical 768x1024 (control)', () => {
  test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true });

  test('LYD-07 el detalle se abre encima como hoy y no hay panel acoplado', async ({ page }) => {
    await abrirMovimientos(page);
    await filas(page).nth(0).tap();
    await expect(page.locator('[data-slot=panel-lateral] app-movimientos-detalle')).toBeVisible();
    await expect(page.locator('[data-slot=velo-del-panel]')).toBeVisible();
    await expect(detalle(page)).toHaveCount(0);
    await page.locator('[data-slot=cerrar-detalle]').tap();
    await expect(page.locator('[data-slot=panel-lateral]')).toHaveCount(0);
  });
});

test.describe('Detalle lateral en escritorio 1280x800', () => {
  test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });

  test('LYD-07 el detalle acompaña a la tabla y cambia con la fila', async ({ page }) => {
    await abrirMovimientosEnTabla(page);
    const panelDeLaFila = page.locator('main').getByRole('complementary', { name: 'Detalle del movimiento' });
    await botonDeFilaDeTabla(page, 0).click();
    await expect(panelDeLaFila).toHaveCount(1);
    const antes = await panelDeLaFila.innerText();
    await botonDeFilaDeTabla(page, 1).click();
    await expect.poll(() => panelDeLaFila.innerText()).not.toBe(antes);
    const tabla = (await page.locator('app-movimientos-tabla').boundingBox())!;
    const panel = (await panelDeLaFila.boundingBox())!;
    expect(tabla.x + tabla.width).toBeLessThanOrEqual(panel.x);
    await sinScrollHorizontal(page);
  });
});
