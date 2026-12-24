import { textosCortados } from '../support/auditoria';
import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { expect, test, type Locator, type Page } from '../support/fixtures';
import { abrirPaleta, buscarMovimientos, dialogo, guardarMovimiento, ir } from '../support/ui';

const descripcion = `E2E Calendario con una descripción bastante larga ${identificadorDeCorrida}`;
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
const [anio, mes, dia] = hoy.split('-').map(Number);
const huecosAntesDelDiaUno = (new Date(Date.UTC(anio, mes - 1, 1)).getUTCDay() + 6) % 7;
const diasDelMes = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
const celdasDelMes = Math.ceil((huecosAntesDelDiaUno + diasDelMes) / 7) * 7;
const vistas = ['day', 'week', 'month', 'year'] as const;
type Vista = (typeof vistas)[number];

const titulo = (page: Page): Locator => page.locator('[data-slot=cabecera-de-calendario] h2');
const control = (page: Page, marca: 'hoy' | 'siguiente' | 'anterior'): Locator =>
  page.locator(`[data-tour=calendario-${marca}]`);
const eventoDelDia = (page: Page): Locator =>
  page.locator('[data-slot=calendar-event]').filter({ hasText: descripcion });
const diaDeLaSemana = (page: Page): Locator =>
  page.locator('[data-slot=calendario-semana] [data-slot=calendar-day]').filter({ hasText: descripcion });
const diaMarcado = (page: Page): Locator => page.locator('[data-slot=calendar-day][aria-pressed=true]');
const mesDelAnio = (page: Page, numero: number): Locator => page.locator('[data-slot=calendar-month]').nth(numero - 1);
const cuentaDelMes = (page: Page, numero: number): Locator => mesDelAnio(page, numero).getByText(/ operaciones$/);

async function listo(page: Page): Promise<void> {
  await expect(page.locator('hlm-spinner, .animate-spin')).toHaveCount(0);
  await page.waitForLoadState('networkidle');
}

async function elegirVista(page: Page, vista: Vista): Promise<void> {
  const boton = page.locator('[data-tour=calendario-vistas]').getByRole('tab').nth(vistas.indexOf(vista));
  await boton.click();
  await expect(boton).toHaveAttribute('aria-selected', 'true');
  await listo(page);
}

async function mover(page: Page, marca: 'siguiente' | 'anterior'): Promise<string> {
  const antes = (await titulo(page).innerText()).trim();
  await control(page, marca).click();
  await expect(titulo(page)).not.toHaveText(antes, { useInnerText: true });
  await listo(page);
  return antes;
}

test('CAL-01 eje completo de 24 horas en el día', async ({ page }) => {
  await irAlCalendario(page, 'day');
  const celdas = page.locator('[data-slot=calendar-hour]');
  await expect(celdas).toHaveCount(24);
  for (let hora = 0; hora < 24; hora++) {
    await expect(page.locator(`[data-slot=calendar-hour][data-hora="${hora}"]`)).toHaveCount(1);
  }
  await celdas.last().scrollIntoViewIfNeeded();
  await expect(celdas.last()).toBeInViewport();
});

test('CAL-01 la semana lista sus siete días', async ({ page }) => {
  await irAlCalendario(page, 'week');
  const dias = page.locator('[data-slot=calendario-semana] [data-slot=calendar-day]');
  await expect(dias).toHaveCount(7);
  await dias.last().scrollIntoViewIfNeeded();
  await expect(dias.last()).toBeInViewport();
});

async function movimientosDelDia(page: Page, fecha: string): Promise<number> {
  const respuesta = await page.request.post(`${apiUrl}/api/v1/movements/search`, {
    data: { page: { page: 1, size: 100 }, filter: { range: { start: fecha, end: fecha } } },
  });
  expect(respuesta.ok()).toBeTruthy();
  const resultado = await respuesta.json();
  expect(Number.isInteger(resultado.total)).toBe(true);
  return resultado.total;
}

async function irAFecha(page: Page, anioElegido: number, diaElegido: number): Promise<void> {
  await page.locator('[data-tour=calendario-ir-a-fecha] button').first().click();
  const calendario = page.locator('[data-slot=popover-content]').last();
  await expect(calendario).toBeVisible();
  await calendario.locator('[data-slot=select-trigger]').last().click();
  await page.getByRole('option', { name: String(anioElegido), exact: true }).click();
  const celdas = calendario.getByRole('gridcell', { name: String(diaElegido), exact: true });
  await (diaElegido > 15 ? celdas.last() : celdas.first()).click();
  await expect(calendario).toBeHidden();
  await listo(page);
}

async function irAlCalendario(page: Page, vista: Vista): Promise<void> {
  await ir(page, `calendar?vista=${vista}`);
  await listo(page);
}

test.describe('Calendario: día, semana, mes y año', () => {
  test.describe.configure({ mode: 'serial' });

  test('CAL-04 se registra un gasto de hoy desde la interfaz', async ({ page, vigilancia }) => {
    await irAlCalendario(page, 'month');
    await abrirPaleta(page, 'Nuevo gasto');
    await expect(dialogo(page).locator('input[name=amount]')).toBeVisible();
    await guardarMovimiento(page, vigilancia, { monto: 12345, descripcion });
    await expect.poll(async () => (await buscarMovimientos(page, descripcion)).length).toBe(1);
  });

  for (const vista of ['day', 'week'] as const) {
    test(`CAL-04 la vista ${vista} muestra el gasto, avanza, retrocede y persiste`, async ({ page }) => {
      await irAlCalendario(page, 'month');
      await elegirVista(page, vista);
      const evento = (pagina: Page): Locator => (vista === 'day' ? eventoDelDia(pagina) : diaDeLaSemana(pagina));
      await expect(evento(page)).toBeVisible();
      if (vista === 'day') await expect(page.locator('[data-slot=calendar-all-day]')).toHaveCount(1);

      const periodoDeHoy = await mover(page, 'siguiente');
      await expect(evento(page)).toHaveCount(0);
      await mover(page, 'anterior');
      await expect(titulo(page)).toHaveText(periodoDeHoy, { useInnerText: true });
      await expect(evento(page)).toBeVisible();

      await mover(page, 'anterior');
      await expect(evento(page)).toHaveCount(0);
      await mover(page, 'siguiente');

      await page.reload({ waitUntil: 'domcontentloaded' });
      await listo(page);
      await expect(page).toHaveURL(new RegExp(`vista=${vista}`));
      await expect(evento(page)).toBeVisible();
    });
  }

  test('CAL-04 la vista mes cuenta los movimientos del día, avanza, retrocede y persiste', async ({ page }) => {
    await irAlCalendario(page, 'month');
    const total = await movimientosDelDia(page, hoy);
    expect(total).toBeGreaterThan(0);
    const celda = diaMarcado(page);
    await expect(celda).toContainText(`, ${total} movimientos`);
    await expect(page.locator('[data-slot=calendar-day]')).toHaveCount(celdasDelMes);

    const periodoDeHoy = await mover(page, 'siguiente');
    await expect(page.locator('[data-slot=calendar-day]').filter({ hasText: descripcion })).toHaveCount(0);
    await mover(page, 'anterior');
    await expect(titulo(page)).toHaveText(periodoDeHoy, { useInnerText: true });

    await page.reload({ waitUntil: 'domcontentloaded' });
    await listo(page);
    await expect(diaMarcado(page)).toContainText(`, ${total} movimientos`);
    await diaMarcado(page).click();
    await expect(page.getByText(descripcion).filter({ visible: true }).first()).toBeVisible();
  });

  test('CAL-04 la vista año cuenta el mes, avanza, retrocede y abre el mes', async ({ page }) => {
    await irAlCalendario(page, 'month');
    await elegirVista(page, 'year');
    await expect(page.locator('[data-slot=calendar-month]')).toHaveCount(12);
    await expect(titulo(page)).toHaveText(String(anio));
    await expect(cuentaDelMes(page, mes)).toHaveText(/^[1-9]\d* /);
    const total = await cuentaDelMes(page, mes).innerText();

    await mover(page, 'siguiente');
    await expect(titulo(page)).toHaveText(String(anio + 1));
    await expect(cuentaDelMes(page, mes)).toHaveText('0 operaciones');
    await mover(page, 'anterior');
    await expect(cuentaDelMes(page, mes)).toHaveText(total);
    await mover(page, 'anterior');
    await expect(titulo(page)).toHaveText(String(anio - 1));
    await mover(page, 'siguiente');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await listo(page);
    await expect(cuentaDelMes(page, mes)).toHaveText(total);
    await mesDelAnio(page, mes).click();
    await expect(titulo(page)).toContainText(String(anio));
    await expect(page.locator('[data-slot=calendar-day]')).toHaveCount(celdasDelMes);
  });

  test('CAL-04 «ir a una fecha» lleva cada vista a esa fecha y volver recupera el gasto', async ({ page }) => {
    await irAlCalendario(page, 'day');
    await expect(eventoDelDia(page)).toBeVisible();
    await irAFecha(page, anio - 1, 15);
    await expect(titulo(page)).toContainText(`15`);
    await expect(titulo(page)).toContainText(String(anio - 1));
    await expect(eventoDelDia(page)).toHaveCount(0);

    await elegirVista(page, 'week');
    await expect(titulo(page)).toContainText(String(anio - 1));
    await expect(eventoDelDia(page)).toHaveCount(0);
    await elegirVista(page, 'month');
    await expect(titulo(page)).toContainText(String(anio - 1));
    await expect(diaMarcado(page).locator('b')).toHaveText('15');
    await elegirVista(page, 'year');
    await expect(titulo(page)).toHaveText(String(anio - 1));

    await elegirVista(page, 'day');
    await irAFecha(page, anio, dia);
    await expect(eventoDelDia(page)).toBeVisible();
  });
});

const tamanos = [
  { ancho: 390, alto: 844, tactil: true },
  { ancho: 820, alto: 1180, tactil: true },
  { ancho: 1440, alto: 900, tactil: false },
];

for (const tamano of tamanos) {
  test.describe(`Calendario sin textos cortados · ${tamano.ancho}px`, () => {
    test.use({ viewport: { width: tamano.ancho, height: tamano.alto }, hasTouch: tamano.tactil });

    for (const vista of vistas) {
      test(`CAL-04 vista ${vista}`, async ({ page }) => {
        await irAlCalendario(page, vista);
        expect(await textosCortados(page)).toEqual([]);
      });
    }
  });
}
