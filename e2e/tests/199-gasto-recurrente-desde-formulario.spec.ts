import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { atajo, buscarMovimientos, esperarMovimiento, guardarMovimiento, ir } from '../support/ui';

const descripcion = `E2E arriendo recurrente ${identificadorDeCorrida}`;
const enUnAnio = new Date(Date.now() + 366 * 86_400_000).toISOString().slice(0, 10);

test('REC-10 un gasto marcado como recurrente crea su recurrencia y se proyecta en los meses siguientes', async ({
  page,
  vigilancia,
}) => {
  await ir(page, 'movements');
  await atajo(page, 'n', 'g');
  const abrir = page.locator('[data-slot=abrir-recurrentes-flotante]:visible');
  const panel = page.locator('[data-slot=recurrentes-flotante]');
  await abrir.click();
  await panel.locator('[data-tour=form-recurrente-regla] [data-slot=select-trigger]').click();
  await page.getByRole('option', { name: /^Sí$/i }).click();
  await expect(panel.locator('[data-tour=form-frecuencia]')).toContainText(/Mensual/i);
  await panel.locator('[data-slot=cerrar-recurrentes-flotante]').click();

  const escrituras = await guardarMovimiento(page, vigilancia, { monto: 82_000, descripcion });
  expect(escrituras).toMatch(/POST .*recurrences\/registration/);
  expect(escrituras).not.toMatch(/POST .*\/movements(?:\s|$)/);
  await esperarMovimiento(page, descripcion, 82_000);

  const [movimiento] = await buscarMovimientos(page, descripcion);
  const recurrencia = (movimiento as unknown as { links: { recurrence?: string } }).links.recurrence;
  expect(recurrencia).toBeTruthy();

  const proyectadas = (await (
    await page.request.get(`${apiUrl}/api/v1/calendar/projected?from=${movimiento.date}&to=${enUnAnio}`)
  ).json()) as { recurrence: { id: string }; occurrence: string }[];
  const fechas = proyectadas.filter((p) => p.recurrence.id === recurrencia).map((p) => p.occurrence);
  expect(fechas.length).toBeGreaterThanOrEqual(11);
  expect(fechas).not.toContain(movimiento.date);

  await ir(page, 'calendar');
  await page.reload();
  await page.locator('[data-slot=abrir-recurrentes]').click();
  await expect(page.locator('[data-slot=series-recurrentes] li').filter({ hasText: descripcion })).toBeVisible();
  const fila = page.locator('[data-slot=series-recurrentes] li').filter({ hasText: descripcion });
  await fila.getByRole('button').click();
  const ficha = page.locator('[data-slot=ficha-recurrente]');
  await expect(ficha).toContainText(descripcion);
  await ficha.getByRole('button', { name: 'Editar', exact: true }).click();
  await ficha.locator('input[name=amount]').fill('93000');
  const marcaEdicion = vigilancia.marca();
  await ficha.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect.poll(() => vigilancia.exitosasDesde(marcaEdicion, /PUT .*recurrences/).length).toBe(1);
  await expect(ficha.locator('input[name=amount]')).toHaveCount(0);
  const nuevasProyecciones = (await (
    await page.request.get(`${apiUrl}/api/v1/calendar/projected?from=${movimiento.date}&to=${enUnAnio}`)
  ).json()) as { recurrence: { id: string }; occurrence: string; amount: { amount: string } }[];
  const nuevas = nuevasProyecciones.filter((p) => p.recurrence.id === recurrencia);
  expect(nuevas.map((p) => p.occurrence)).toEqual(fechas);
  expect(nuevas.every((p) => Number(p.amount.amount) === 93000)).toBe(true);
  await esperarMovimiento(page, descripcion, 82_000);

  await ficha.locator('[data-tour="calendario-eliminar"]').click();
  const marcaCancelacion = vigilancia.marca();
  await page.locator('[role=alertdialog] button').last().click();
  await expect.poll(() => vigilancia.exitosasDesde(marcaCancelacion, /DELETE .*recurrences/).length).toBe(1);
  await expect(fila).toHaveCount(0);
  const finales = (await (
    await page.request.get(`${apiUrl}/api/v1/calendar/projected?from=${movimiento.date}&to=${enUnAnio}`)
  ).json()) as { recurrence: { id: string } }[];
  expect(finales.some((p) => p.recurrence.id === recurrencia)).toBe(false);
  await esperarMovimiento(page, descripcion, 82_000);
});
