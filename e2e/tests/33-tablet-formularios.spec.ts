import type { Locator, Page } from '@playwright/test';
import { analizarAxe } from '../support/auditoria';
import { identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { nombres } from '../support/semilla';
import { dialogo, elegir, elegirCuentaCompacta, esperarMovimiento, guardarMovimientoCompacto, ir } from '../support/ui';

const corrida = identificadorDeCorrida;
const ANCHO_DE_HOJA = 480;
const ANCHO_MAXIMO_DEL_PANEL_HORIZONTAL = 672;

const PANTALLAS_DE_PIE = [
  { nombre: 'tablet vertical', ancho: 820, alto: 1180 },
  { nombre: 'tablet horizontal', ancho: 1180, alto: 820 },
];

const TABLETAS = [
  { nombre: 'tablet horizontal', ancho: 1024, alto: 768 },
  { nombre: 'tablet vertical', ancho: 768, alto: 1024 },
];

const filas = (page: Page): Locator => page.locator('main tr:has([data-slot=abrir-fila-movimiento-tableta])');

const menuDeCabecera = (page: Page): Locator => page.getByRole('button', { name: 'Más acciones' });

const botonNuevoMovimiento = (page: Page): Locator => page.getByRole('button', { name: 'Nuevo movimiento' }).first();

async function medidas(locator: Locator) {
  let anterior = '';
  await expect
    .poll(async () => {
      const actual = JSON.stringify(await locator.boundingBox());
      const quieta = actual === anterior;
      anterior = actual;
      return quieta;
    })
    .toBe(true);
  return (await locator.boundingBox())!;
}

async function atajo(page: Page, ...teclas: string[]): Promise<void> {
  // El main tiene foco real; la cabecera sticky puede interceptar el clic en su esquina.
  const contenido = page.locator('main').first();
  await expect(contenido).toHaveAttribute('tabindex', '-1');
  await contenido.focus();
  await expect(contenido).toBeFocused();
  for (const tecla of teclas) await page.keyboard.press(tecla);
}

async function cuentaAbierta(page: Page, tipo?: string): Promise<Locator> {
  await atajo(page, 'n', 'c');
  const formulario = dialogo(page);
  await expect(formulario).toBeVisible();
  if (tipo) await elegir(formulario, 'Tipo de cuenta', new RegExp(`^\\s*${tipo}\\s*$`));
  return formulario;
}

async function sinScrollHorizontal(page: Page): Promise<void> {
  const [pagina, vista] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(pagina).toBeLessThanOrEqual(vista);
}

for (const tableta of TABLETAS) {
  test.describe(`Formularios en ${tableta.nombre} ${tableta.ancho}x${tableta.alto}`, () => {
    test.use({ viewport: { width: tableta.ancho, height: tableta.alto }, hasTouch: true });

    test(`HOJ-01 «Nuevo movimiento» abre un panel lateral en ambas orientaciones`, async ({ page }) => {
      await ir(page, 'movements');
      await expect(filas(page).first()).toBeVisible();
      const lista = await medidas(filas(page).first());
      await botonNuevoMovimiento(page).click();
      const hoja = dialogo(page);
      await expect(hoja).toBeVisible();
      const horizontal = tableta.ancho > tableta.alto;
      await expect(hoja).toHaveAttribute('data-superficie', 'hoja');
      await expect(hoja).toHaveAttribute('data-side', horizontal ? 'right' : 'bottom');
      const caja = await medidas(hoja);
      if (horizontal) {
        const anchoEsperado = Math.min(ANCHO_MAXIMO_DEL_PANEL_HORIZONTAL, tableta.ancho * 0.72);
        expect(Math.abs(caja.width - anchoEsperado)).toBeLessThanOrEqual(2);
        expect(Math.abs(caja.x + caja.width - tableta.ancho)).toBeLessThanOrEqual(2);
        expect(caja.height).toBeLessThan(tableta.alto);
        expect(Math.abs(caja.y + caja.height / 2 - tableta.alto / 2)).toBeLessThanOrEqual(2);
        expect(lista.x).toBeLessThan(caja.x);
        await expect(hoja.locator('[data-slot=formulario-tableta]')).toHaveAttribute('data-orientacion', 'horizontal');
        await expect(hoja.locator('[data-slot=campos-del-movimiento]')).toBeVisible();
      } else {
        expect(caja.x).toBeCloseTo(0, 0);
        expect(caja.width).toBeCloseTo(tableta.ancho, 0);
        expect(Math.abs(caja.y + caja.height - tableta.alto)).toBeLessThanOrEqual(2);
        expect(caja.height).toBeLessThan(tableta.alto * 0.86);
        expect(caja.y).toBeGreaterThan(0);
      }
      // Elección explícita de Héctor: «El adaptable», limitado por el viewport.
      expect(caja.height).toBeGreaterThan(0);
      expect(await hoja.evaluate((el) => (el as HTMLElement).style.height)).toBe('fit-content');
      expect(await hoja.evaluate((el) => (el as HTMLElement).style.maxHeight)).toBe(horizontal ? '100dvh' : '86dvh');
      const cuerpo = hoja.locator('[data-slot=cuerpo-de-hoja]');
      await expect(cuerpo).toHaveCSS('overflow-y', 'auto');
      const guardar = hoja.locator('button[type=submit]');
      const cancelar = hoja.getByRole('button', { name: 'Cancelar', exact: true });
      await expect(guardar).toBeInViewport({ ratio: 1 });
      await expect(cancelar).toBeInViewport({ ratio: 1 });
      await cuerpo.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
      });
      await expect(guardar).toBeInViewport({ ratio: 1 });
      await expect(cancelar).toBeInViewport({ ratio: 1 });
      console.info('[PANEL-ADAPTABLE] HOJ-01 %sx%s %j', tableta.ancho, tableta.alto, caja);
      await expect(filas(page).first()).toBeVisible();
      await sinScrollHorizontal(page);
    });

    test(`HOJ-02 Guardar y Cancelar quedan visibles aunque el formulario sea largo`, async ({ page }) => {
      await ir(page, 'accounts');
      const hoja = await cuentaAbierta(page, 'Crédito');
      const guardar = hoja.locator('button[type=submit]');
      const cancelar = hoja.getByRole('button', { name: 'Cancelar' });
      const desborda = await hoja.evaluate((nodo) =>
        [...nodo.querySelectorAll<HTMLElement>('*')].some(
          (hijo) => hijo.scrollHeight > hijo.clientHeight + 40 && getComputedStyle(hijo).overflowY !== 'visible',
        ),
      );
      expect(desborda, 'el cuerpo de la hoja tiene scroll propio').toBe(true);
      for (const boton of [guardar, cancelar]) {
        await expect(boton).toBeInViewport({ ratio: 1 });
        expect((await medidas(boton)).height).toBeGreaterThanOrEqual(44);
      }
      const barra = await medidas(hoja.locator('footer[finAcciones]'));
      expect(barra.y + barra.height).toBeGreaterThan(tableta.alto - 40);
      await sinScrollHorizontal(page);
    });

    test(`HOJ-03 el movimiento con tarjeta conserva la barra de acciones a la vista`, async ({ page }) => {
      await ir(page, 'movements');
      await atajo(page, 'n', 'g');
      const hoja = dialogo(page);
      await elegir(hoja, 'Cuenta o tarjeta', nombres.tarjeta);
      await expect(hoja.locator('button[type=submit]')).toBeInViewport({ ratio: 1 });
      await expect(hoja.getByRole('button', { name: 'Cancelar' })).toBeInViewport({ ratio: 1 });
    });

    test(`HOJ-04 registrar un gasto completo desde la hoja lo guarda y aparece en la tabla`, async ({
      page,
      vigilancia,
    }) => {
      const descripcion = `E2E hoja gasto ${tableta.ancho} ${corrida}`;
      await ir(page, 'movements');
      await atajo(page, 'n', 'g');
      await guardarMovimientoCompacto(page, vigilancia, {
        monto: 41_000,
        descripcion,
        categoria: nombres.mercado,
      });
      await esperarMovimiento(page, descripcion, 41_000);
      const buscador = page.locator('main input[type=search], main input[placeholder*="Buscar"]').first();
      await buscador.fill(descripcion);
      await buscador.press('Enter');
      await expect(filas(page).filter({ hasText: descripcion }).first()).toBeVisible();
    });

    test(`HOJ-05 Escape cierra la hoja de movimiento y devuelve el foco al botón`, async ({ page }) => {
      await ir(page, 'movements');
      const boton = botonNuevoMovimiento(page);
      await boton.click();
      const hoja = dialogo(page);
      await expect(hoja).toBeVisible();
      await expect(page.locator('[role=dialog][aria-modal=true]')).toHaveCount(1);
      await page.keyboard.press('Escape');
      await expect(hoja).toBeHidden();
      await expect(boton).toBeFocused();
    });

    test(`HOJ-06 «Nueva cuenta» es hoja lateral y Escape devuelve el foco al menú de la cabecera`, async ({ page }) => {
      await ir(page, 'accounts');
      const boton = menuDeCabecera(page);
      await boton.click();
      await page.getByRole('menuitem', { name: 'Nueva cuenta' }).click();
      const hoja = dialogo(page);
      await expect(hoja).toHaveAttribute('data-superficie', 'hoja');
      const caja = await medidas(hoja);
      expect(Math.abs(caja.width - ANCHO_DE_HOJA)).toBeLessThanOrEqual(2);
      expect(Math.abs(caja.x + caja.width - tableta.ancho)).toBeLessThanOrEqual(2);
      await expect(hoja.locator('button[type=submit]')).toBeInViewport({ ratio: 1 });
      await page.keyboard.press('Escape');
      await expect(hoja).toBeHidden();
      await expect(boton).toBeFocused();
    });

    test(`HOJ-07 «Inversión» es hoja lateral y Escape devuelve el foco al botón`, async ({ page }) => {
      await ir(page, 'portfolio');
      const boton = menuDeCabecera(page);
      await boton.click();
      await page.getByRole('menuitem', { name: 'Inversión', exact: true }).click();
      const hoja = dialogo(page);
      await expect(hoja).toHaveAttribute('data-superficie', 'hoja');
      const caja = await medidas(hoja);
      expect(Math.abs(caja.width - ANCHO_DE_HOJA)).toBeLessThanOrEqual(2);
      await expect(hoja.locator('button[type=submit]')).toBeInViewport({ ratio: 1 });
      await page.keyboard.press('Escape');
      await expect(hoja).toBeHidden();
      await expect(boton).toBeFocused();
    });

    test(`HOJ-08 los controles táctiles de la hoja miden al menos 44 px y los selectores caben en pantalla`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await ir(page, 'movements');
      await atajo(page, 'n', 'g');
      const hoja = dialogo(page);
      await expect(hoja).toBeVisible();
      await medidas(hoja);
      const chicos = await hoja.evaluate((nodo) =>
        [
          ...nodo.querySelectorAll<HTMLElement>(
            'button, input:not([type=checkbox]):not([type=radio]):not([type=hidden]), [data-slot=select-trigger]',
          ),
        ]
          .filter((el) => el.offsetParent !== null && el.getBoundingClientRect().height > 0)
          .filter((el) => {
            const marco = el.closest('[data-slot=contorno-editable]');
            // The label activates the input even when tapping the visible outline.
            // Count that actual target only if it exists and belongs to this input.
            const objetivo =
              el instanceof HTMLInputElement &&
              marco?.getClientRects().length &&
              [...(el.labels ?? [])].some((etiqueta) => etiqueta.contains(marco))
                ? marco
                : el;
            return objetivo.getBoundingClientRect().height < 43.5;
          })
          .map((el) => `${el.tagName} ${el.getAttribute('aria-label') ?? el.getAttribute('name') ?? ''}`),
      );
      expect(chicos).toEqual([]);
      await hoja.locator('[data-slot=select-trigger]').first().click();
      const lista = page
        .locator('[role=listbox]:visible')
        .filter({ hasNot: page.locator('tr:has([data-slot=abrir-fila-movimiento-tableta])') })
        .last();
      await expect(lista).toBeVisible();
      const caja = await medidas(lista);
      expect(caja.x).toBeGreaterThanOrEqual(0);
      expect(caja.y).toBeGreaterThanOrEqual(0);
      expect(caja.x + caja.width).toBeLessThanOrEqual(tableta.ancho + 1);
      expect(caja.y + caja.height).toBeLessThanOrEqual(tableta.alto + 1);
      await page.keyboard.press('Escape');
    });

    test(`HOJ-09 axe sin fallos graves con la hoja abierta`, async ({ page }) => {
      await ir(page, 'accounts');
      await cuentaAbierta(page);
      const graves = (await analizarAxe(page)).filter((h) => h.impacto === 'serious' || h.impacto === 'critical');
      expect(graves).toEqual([]);
    });
  });
}

for (const pantalla of PANTALLAS_DE_PIE) {
  test.describe(`Pie de acciones en ${pantalla.nombre} ${pantalla.ancho}x${pantalla.alto}`, () => {
    test.use({ viewport: { width: pantalla.ancho, height: pantalla.alto }, hasTouch: true });

    async function pegadoAlBorde(hoja: Locator): Promise<void> {
      const caja = await medidas(hoja);
      const pie = await medidas(hoja.locator('[data-slot=acciones-del-formulario]'));
      expect(Math.abs(caja.y + caja.height - (pie.y + pie.height))).toBeLessThanOrEqual(1);
    }

    test('PIE-01 el formulario corto de gasto deja el pie pegado al borde inferior de la hoja', async ({ page }) => {
      await ir(page, 'movements');
      await atajo(page, 'n', 'g');
      const hoja = dialogo(page);
      await expect(hoja).toHaveAttribute('data-superficie', 'hoja');
      await pegadoAlBorde(hoja);
      await expect(hoja.locator('button[type=submit]')).toBeInViewport({ ratio: 1 });
      await expect(hoja.getByRole('button', { name: 'Cancelar' })).toBeInViewport({ ratio: 1 });
    });

    test('PIE-02 el formulario largo de tarjeta mantiene el pie pegado y solo el cuerpo se desplaza', async ({
      page,
    }) => {
      await ir(page, 'movements');
      await atajo(page, 'n', 'g');
      const hoja = dialogo(page);
      await elegirCuentaCompacta(hoja, nombres.tarjeta);
      const barra = hoja.locator('[data-slot=acciones-del-formulario]');
      const cuerpo = hoja.locator('[data-slot=cuerpo-de-hoja], ng-scrollbar > *').first();
      await pegadoAlBorde(hoja);
      await cuerpo.evaluate((nodo) => nodo.scrollTo({ top: nodo.scrollHeight }));
      await pegadoAlBorde(hoja);
      const ultimo = await medidas(hoja.locator('form').locator('input, [data-slot=select-trigger]').last());
      expect(ultimo.y + ultimo.height).toBeLessThanOrEqual((await medidas(barra)).y + 1);
      await expect(hoja.locator('button[type=submit]')).toBeInViewport({ ratio: 1 });
    });
  });
}

test.describe('Formularios en escritorio 1280x800 (control)', () => {
  test.use({ viewport: { width: 1280, height: 800 }, hasTouch: true });

  test('HOJ-10 el formulario de movimiento sigue siendo un diálogo centrado', async ({ page }) => {
    await ir(page, 'movements');
    await atajo(page, 'n', 'g');
    const formulario = dialogo(page);
    await expect(formulario).toBeVisible();
    await expect(formulario).toHaveAttribute('data-superficie', 'dialogo');
    const caja = await medidas(formulario);
    expect(Math.abs(caja.x + caja.width / 2 - 640)).toBeLessThanOrEqual(2);
    expect(caja.x + caja.width).toBeLessThan(1280 - 100);
    expect(caja.height).toBeLessThan(800);
    const pie = formulario.locator('footer[finAcciones]');
    expect(await pie.evaluate((nodo) => getComputedStyle(nodo).position)).toBe('static');
    const cajaDePie = await medidas(pie);
    expect(cajaDePie.y + cajaDePie.height).toBeLessThanOrEqual(caja.y + caja.height);
  });

  test('HOJ-11 el formulario de cuenta sigue siendo un diálogo centrado', async ({ page }) => {
    await ir(page, 'accounts');
    const formulario = await cuentaAbierta(page);
    await expect(formulario).toHaveAttribute('data-superficie', 'dialogo');
    const caja = await medidas(formulario);
    expect(Math.abs(caja.x + caja.width / 2 - 640)).toBeLessThanOrEqual(2);
  });
});
