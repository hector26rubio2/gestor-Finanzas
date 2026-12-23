import type { Locator, Page } from '@playwright/test';
import { analizarAxe } from '../support/auditoria';
import { identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { nombres } from '../support/semilla';
import { atajo, buscarMovimientos, esperarMovimiento, guardarMovimientoCompacto, ir } from '../support/ui';

const corrida = identificadorDeCorrida;

const filas = (page: Page): Locator => page.locator('main tr:has([data-slot=abrir-fila-movimiento-tableta])');
const filasDeTabla = (page: Page): Locator => page.locator('main table tbody:not([data-slot=encabezado-de-grupo]) tr');
const detalle = (page: Page): Locator => page.locator('main').getByRole('complementary');
const telon = (page: Page): Locator => page.locator('[data-slot=sheet-overlay], .cdk-overlay-backdrop');
const botonDeFila = (page: Page, indice: number): Locator =>
  filas(page).nth(indice).locator('[data-slot=abrir-fila-movimiento-tableta]');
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
        const tabla = document.querySelector('[data-testid=table-scroll]');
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

  test('LYD-01 el detalle se superpone sin cambiar el ancho de la tabla', async ({ page }) => {
    const anchoSinDetalle = await anchoDeLaLista(page);
    await botonDeFila(page, 0).tap();
    await expect(detalle(page)).toBeVisible();
    await expect(filas(page).first()).toBeVisible();
    const lista = (await filas(page).first().boundingBox())!;
    const panel = (await detalle(page).boundingBox())!;
    expect(lista.x + lista.width).toBeGreaterThan(panel.x + 1);
    expect(panel.width).toBeGreaterThanOrEqual(340);
    expect(panel.width).toBeLessThanOrEqual(432 + 1);
    expect(panel.x + panel.width).toBeLessThanOrEqual(1024);
    expect(lista.width).toBeCloseTo(anchoSinDetalle, 0);
    await expect(page.locator('[data-slot=zona-detalle][role=dialog]')).toBeVisible();
    await sinScrollHorizontal(page);
  });

  test('LYD-02 cerrar y abrir otra fila cambia la selección sin navegar', async ({ page }) => {
    await botonDeFila(page, 0).tap();
    await expect(detalle(page)).toBeVisible();
    const antes = await detalle(page).innerText();
    const ruta = page.url();
    await page.keyboard.press('Escape');
    await expect(detalle(page)).toHaveCount(0);
    await botonDeFila(page, 2).tap();
    await expect(detalle(page)).toBeVisible();
    await expect.poll(() => detalle(page).innerText()).not.toBe(antes);
    expect(page.url()).toBe(ruta);
    await expect(page.locator('main tr[aria-current=true]:has([data-slot=abrir-fila-movimiento-tableta])')).toHaveCount(
      1,
    );
    await expect(filas(page).nth(2)).toHaveAttribute('aria-current', 'true');
    await expect(filas(page).nth(0)).not.toHaveAttribute('aria-current', 'true');
  });

  test('LYD-03 Escape y el botón cierran el detalle y la tabla recupera el ancho', async ({ page }) => {
    const ancho = await anchoDeLaLista(page);
    await botonDeFila(page, 0).tap();
    await expect(detalle(page)).toBeVisible();
    expect(await anchoDeLaLista(page)).toBeCloseTo(ancho, 0);
    await page.keyboard.press('Escape');
    await expect(detalle(page)).toHaveCount(0);
    await expect.poll(() => anchoDeLaLista(page)).toBeCloseTo(ancho, 0);

    await botonDeFila(page, 1).tap();
    await expect(detalle(page)).toBeVisible();
    const cerrar = detalle(page).getByRole('button', { name: 'Cerrar' });
    const caja = (await cerrar.boundingBox())!;
    expect(Math.round(caja.height)).toBeGreaterThanOrEqual(44);
    expect(Math.round(caja.width)).toBeGreaterThanOrEqual(44);
    await cerrar.tap();
    await expect(detalle(page)).toHaveCount(0);
    await expect(page.locator('main tr[aria-current=true]:has([data-slot=abrir-fila-movimiento-tableta])')).toHaveCount(
      0,
    );
    await expect.poll(() => anchoDeLaLista(page)).toBeCloseTo(ancho, 0);
  });

  test('LYD-04 el foco pasa al detalle al abrirlo y Escape lo devuelve a la fila', async ({ page }) => {
    await botonDeFila(page, 0).focus();
    await page.keyboard.press('Enter');
    await expect(detalle(page)).toBeVisible();
    await expect(detalle(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(detalle(page)).toHaveCount(0);
    await expect(botonDeFila(page, 0)).toBeFocused();
  });

  test('LYD-05 axe sin fallos graves con el detalle abierto', async ({ page }) => {
    await botonDeFila(page, 0).tap();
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
    await botonDeFila(page, 0).tap();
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
    await botonDeFila(page, 0).tap();
    await expect(page.locator('[data-slot=panel-lateral] app-movimientos-detalle')).toBeVisible();
    await expect(page.locator('[data-slot=velo-del-panel]')).toBeVisible();
    await expect(page.locator('[data-slot=zona-detalle]')).toBeHidden();
  });
});

test.describe('Detalle lateral en escritorio 1280x800', () => {
  test.use({ viewport: { width: 1280, height: 800 }, hasTouch: true, reducedMotion: 'reduce' });

  test('LYD-07 el panel lateral no reemplaza ni reduce la tabla', async ({ page }) => {
    await abrirMovimientosEnTabla(page);
    const lista = page.locator('main table');
    const antes = (await lista.boundingBox())!;
    await botonDeFilaDeTabla(page, 0).tap();
    const detalle = page.locator('[data-superficie=inspector]');
    await expect(detalle.getByRole('heading', { name: 'Detalle del movimiento' })).toBeVisible();
    await expect(lista).toBeVisible();
    await sinScrollHorizontal(page);
    expect(Math.abs((await lista.boundingBox())!.width - antes.width)).toBeLessThanOrEqual(1);
    await expect(detalle).toHaveAttribute('data-side', 'right');
    await expect
      .poll(async () => {
        const rect = (await detalle.boundingBox())!;
        return Math.abs(1280 - rect.x - rect.width);
      })
      .toBeLessThanOrEqual(1);
    await detalle.getByRole('button', { name: 'Cerrar panel', exact: true }).click();
    await expect(detalle).toHaveCount(0);
    await expect(lista).toBeVisible();
  });
});
