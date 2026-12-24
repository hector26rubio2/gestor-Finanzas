import { expect, type Locator, type Page } from '@playwright/test';
import { apiUrl } from './entorno';
import type { Vigilancia } from './fixtures';

export const dialogo = (page: Page): Locator =>
  page.locator('[role=dialog], [data-superficie=dialogo], [data-superficie=hoja]').last();

export const panelLateral = (page: Page): Locator =>
  page.locator('[role=dialog], [data-slot=sheet-content], main [role=complementary]').last();

export async function ir(page: Page, ruta: string): Promise<void> {
  await page.goto(`/${ruta}`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-page], fin-sin-seccion').first()).toBeVisible();
}

export async function enfocarContenido(page: Page): Promise<void> {
  await page
    .locator('main')
    .first()
    .click({ position: { x: 3, y: 3 } });
}

export async function atajo(page: Page, ...teclas: string[]): Promise<void> {
  await enfocarContenido(page);
  for (const tecla of teclas) await page.keyboard.press(tecla);
}

export async function abrirPaleta(page: Page, texto: string): Promise<void> {
  await page.keyboard.press('Control+k');
  const entrada = dialogo(page).locator('input').first();
  await expect(entrada).toBeFocused();
  await entrada.fill(texto);
  await page.keyboard.press('Enter');
}

export const detalleAcoplado = (page: Page): Locator =>
  page.getByRole('complementary', { name: 'Detalle del movimiento', exact: true });

export async function guardarDialogo(
  page: Page,
  vigilancia: Vigilancia,
  patron: RegExp,
  boton = 'button[type=submit]',
): Promise<void> {
  const formulario = dialogo(page);
  const marca = vigilancia.marca();
  await formulario.locator(boton).last().click();
  await expect
    .poll(() => vigilancia.exitosasDesde(marca, patron).length, { message: `sin escritura exitosa ${patron}` })
    .toBeGreaterThan(0);
}

export async function llenarNumerosVacios(contenedor: Locator, valor: string): Promise<void> {
  const numeros = contenedor.locator('input[type=number], input[inputmode=decimal]');
  const total = await numeros.count();
  for (let i = 0; i < total; i += 1) {
    if (Number(await numeros.nth(i).inputValue()) <= 0) await numeros.nth(i).fill(valor);
  }
}

export async function elegir(contenedor: Locator, etiqueta: string, opcion?: string | RegExp): Promise<void> {
  if (
    /^(categoría|categoria)/i.test(etiqueta) &&
    (await contenedor.locator('[data-slot=abrir-categorias-movimiento]').isVisible())
  ) {
    await elegirCategoriaCompacta(contenedor, opcion ?? /./);
    return;
  }
  const responsabilidad = contenedor.locator('[data-slot=selector-responsabilidad]');
  if (/^responsabilidad/i.test(etiqueta) && (await responsabilidad.isVisible())) {
    await responsabilidad.click();
    const lista = contenedor.page().locator('[data-slot=responsabilidad-flotante]:visible');
    const opciones = lista.getByRole('option');
    const objetivo = opcion ? opciones.filter({ hasText: opcion }).first() : opciones.first();
    await expect(objetivo).toBeVisible();
    await objetivo.click();
    await expect(lista).toBeHidden();
    return;
  }
  const page = contenedor.page();
  const disparador = contenedor.locator(`[data-slot=select-trigger][aria-label^="${etiqueta}"]`).first();
  await disparador.evaluate((nodo) => nodo.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await disparador.click();
  const opciones = page.locator('hlm-select-content:visible [role=option]:visible');
  const objetivo = opcion
    ? opciones.filter({ hasText: opcion }).first()
    : opciones.filter({ hasNotText: /^\s*Selecciona/ }).first();
  await expect(objetivo).toBeVisible();
  await objetivo.click();
  await expect(opciones.first()).toBeHidden();
}

export async function elegirPendientes(contenedor: Locator): Promise<void> {
  for (let vuelta = 0; vuelta < 6; vuelta += 1) {
    const etiquetas = await contenedor.locator('[data-slot=select-trigger]').evaluateAll((disparadores) =>
      disparadores
        .filter((d) => (d as HTMLElement).offsetParent !== null)
        .map((d) => d.getAttribute('aria-label') ?? '')
        .filter((etiqueta) => /:\s*(Selecciona\w*)?\s*$/i.test(etiqueta)),
    );
    if (!etiquetas.length) return;
    await elegir(contenedor, etiquetas[0].replace(/:.*$/, ':'));
  }
}

export interface BusquedaDeMovimientos {
  items: {
    id: string;
    kind: number;
    description: string | null;
    amount: { original: { amount: string; currency: string } };
    date: string;
    reversedBy?: unknown;
    links: Record<string, string | null>;
  }[];
}

export async function buscarMovimientos(page: Page, texto: string): Promise<BusquedaDeMovimientos['items']> {
  const respuesta = await page.request.post(`${apiUrl}/api/v1/movements/search`, {
    data: { page: { page: 1, size: 20 }, filter: { text: texto } },
  });
  expect(respuesta.ok()).toBeTruthy();
  return ((await respuesta.json()) as BusquedaDeMovimientos).items;
}

export async function esperarMovimiento(page: Page, descripcion: string, monto: number): Promise<void> {
  await expect
    .poll(async () => (await buscarMovimientos(page, descripcion)).map((m) => Number(m.amount.original.amount)), {
      message: `el libro debe contener «${descripcion}» por ${monto}`,
    })
    .toContain(monto);
}

export async function desplegarCompromisos(page: Page): Promise<void> {
  const alternar = page.locator('[data-slot=compromisos-alternar]');
  await expect(alternar).toBeVisible();
  if ((await alternar.getAttribute('aria-expanded')) === 'false') await alternar.click();
  await expect(alternar).toHaveAttribute('aria-expanded', 'true');
}

export async function seleccionarCuenta(page: Page, nombre: string): Promise<void> {
  const main = page.locator('main');
  const cuenta = main.locator('[data-slot=seleccionar-tarjeta]').filter({ hasText: nombre }).first();
  const buscar = main.getByPlaceholder('Nombre o terminación');
  await expect(main.locator('[data-slot=seleccionar-tarjeta]').first()).toBeVisible();
  if (await buscar.isVisible()) await buscar.fill(nombre);
  await cuenta.click();
}

export async function abrirFichaDeCuenta(page: Page, nombre: string): Promise<Locator> {
  await seleccionarCuenta(page, nombre);
  await page
    .locator('main')
    .getByRole('button', { name: `Ver extracto y detalle · ${nombre}`, exact: true })
    .click();
  return panelLateral(page);
}

export async function elegirCuentaCompacta(formulario: Locator, nombre: string | RegExp): Promise<void> {
  await elegir(formulario, 'Cuenta o tarjeta', nombre);
  await expect(formulario.locator('[data-slot=select-trigger][aria-label^="Cuenta o tarjeta"]')).toContainText(nombre);
}

export async function elegirCategoriaCompacta(formulario: Locator, nombre: string | RegExp): Promise<void> {
  const abrir = formulario.locator('[data-slot=abrir-categorias-movimiento]');
  await abrir.click();
  const popover = formulario.page().locator('[data-slot=categorias-movimiento-popover]');
  const opcion = popover.locator('[data-slot=categoria-icono]').filter({ hasText: nombre }).first();
  await opcion.click();
  await expect(popover).toHaveCount(0);
  await expect(abrir).toHaveAttribute('aria-label', typeof nombre === 'string' ? new RegExp(nombre) : nombre);
}

export async function guardarMovimientoCompacto(
  page: Page,
  vigilancia: Vigilancia,
  opciones: { monto?: number; descripcion: string; categoria?: string | RegExp },
): Promise<string> {
  const formulario = dialogo(page);
  await formulario.waitFor({ state: 'visible' });
  if (opciones.monto !== undefined) await formulario.locator('input[name=amount]').fill(String(opciones.monto));
  if (opciones.categoria) await elegirCategoriaCompacta(formulario, opciones.categoria);
  await elegirPendientes(formulario);
  await formulario.locator('input[name=description]').fill(opciones.descripcion);
  const marca = vigilancia.marca();
  await formulario.locator('button[type=submit]').click();
  await expect(formulario).toBeHidden();
  const exitosas = vigilancia.exitosasDesde(marca);
  expect(exitosas.length, `escrituras: ${JSON.stringify(vigilancia.escriturasDesde(marca))}`).toBeGreaterThan(0);
  expect(vigilancia.escriturasDesde(marca).filter((e) => e.estado >= 400)).toEqual([]);
  return exitosas.map((e) => `${e.metodo} ${e.ruta}`).join(' ');
}

export async function guardarMovimiento(
  page: Page,
  vigilancia: Vigilancia,
  opciones: { monto?: number; descripcion: string; selecciones?: Record<string, string | RegExp> },
): Promise<string> {
  const formulario = dialogo(page);
  await formulario.waitFor({ state: 'visible' });
  if (opciones.monto !== undefined) await formulario.locator('input[name=amount]').fill(String(opciones.monto));
  for (const [etiqueta, opcion] of Object.entries(opciones.selecciones ?? {}))
    await elegir(formulario, etiqueta, opcion);
  await elegirPendientes(formulario);
  await formulario.locator('input[name=description]').fill(opciones.descripcion);
  const marca = vigilancia.marca();
  await formulario.locator('button[type=submit]').click();
  await expect(formulario).toBeHidden();
  const exitosas = vigilancia.exitosasDesde(marca);
  expect(exitosas.length, `escrituras: ${JSON.stringify(vigilancia.escriturasDesde(marca))}`).toBeGreaterThan(0);
  expect(vigilancia.escriturasDesde(marca).filter((e) => e.estado >= 400)).toEqual([]);
  return exitosas.map((e) => `${e.metodo} ${e.ruta}`).join(' ');
}
