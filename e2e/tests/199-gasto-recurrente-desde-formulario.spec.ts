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
  expect(escrituras).toMatch(/POST .*recurrences.*POST .*movements/);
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
  await expect(page.locator('[data-tour="calendario-recurrentes"] li').filter({ hasText: descripcion })).toBeVisible();
});
