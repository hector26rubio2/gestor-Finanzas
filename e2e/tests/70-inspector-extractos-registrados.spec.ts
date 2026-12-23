import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { buscarMovimientos, elegir, ir, panelLateral } from '../support/ui';

const fecha = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10);
const dinero = (amount: string) => ({ amount, currency: 'COP' });

test('Cuentas Ultrawide registra extracto y vincula parte del abono existente sin generar asientos', async ({
  page,
  semilla,
  vigilancia,
}) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  const tarjetas = await page.request.get(apiUrl + '/api/v1/cards');
  expect(tarjetas.ok()).toBe(true);
  const lista = (await tarjetas.json()) as { id: string; name: string }[];
  const nombre = lista.find((x) => x.id === semilla.tarjeta)?.name;
  expect(nombre).toBeTruthy();

  const motivo = 'Abono ficticio para traza de extracto ' + identificadorDeCorrida;
  const csrf = await page.request.get(apiUrl + '/api/v1/auth/csrf');
  const { token } = (await csrf.json()) as { token: string };
  const pago = await page.request.post(apiUrl + '/api/v1/operations/card-payments', {
    headers: { 'X-CSRF-Token': token },
    data: {
      date: fecha(-2),
      amount: dinero('100000'),
      card: semilla.tarjeta,
      account: semilla.cuentas.ahorros,
      description: motivo,
      idempotencyKey: 'abono-traza-' + identificadorDeCorrida,
    },
  });
  expect(pago.ok(), await pago.text()).toBeTruthy();
  await ir(page, 'accounts');
  const originales = (await buscarMovimientos(page, motivo)).map((m) => m.id).sort();
  expect(originales).toHaveLength(2);
  const antes = vigilancia.marca();

  const main = page.locator('main');
  await main.getByPlaceholder('Nombre o terminación').fill(nombre!);
  await page.getByRole('option', { name: new RegExp(nombre!) }).click({ timeout: 10000 });
  await main.getByRole('button', { name: new RegExp('^Ver detalle: ' + nombre!) }).click({ timeout: 10000 });
  const panel = panelLateral(page).locator('[data-slot="extractos-registrados"]');
  await panel.locator('summary').click();
  await panel.getByRole('button', { name: 'Registrar extracto', exact: true }).click();

  const corte = panel.locator('[data-slot="formulario-corte-registrado"]');
  await corte.locator('input[name="inicio"]').fill(fecha(-35));
  await corte.locator('input[name="corte"]').fill(fecha(-5));
  await corte.locator('input[name="vencimiento"]').fill(fecha(0));
  await corte.locator('input[name="saldo"]').fill('520000');
  await corte.locator('input[name="facturado"]').fill('340000');
  await corte.locator('input[name="minimo"]').fill('65000');
  await corte.getByRole('button', { name: 'Guardar extracto' }).click();

  const fila = panel.locator('[data-slot="corte-registrado"]');
  await expect(fila).toContainText(/340[.,]000/);
  await fila.getByRole('button', { name: 'Vincular abono existente' }).click();
  const vinculo = fila.locator('[data-slot="formulario-vincular-abono"]');
  await elegir(vinculo, 'Elige el movimiento de abono', new RegExp(motivo));
  await vinculo.locator('input[name="importe"]').fill('70000');
  await vinculo.locator('input[name="fecha"]').fill(fecha(-1));
  await vinculo.getByRole('button', { name: 'Confirmar vínculo' }).click();
  const abono = fila.locator('[data-slot="abono-vinculado"]');
  await expect(abono).toContainText(/70[.,]000/);
  await expect(abono).toContainText('Fecha efectiva: ' + fecha(-1));
  await expect(fila).toContainText(/270[.,]000/);
  await abono.getByRole('button', { name: 'Ver movimiento' }).click();
  await expect(page.locator('app-inspector-ficha-movimiento').getByText(motivo, { exact: true })).toBeVisible();

  expect(vigilancia.exitosasDesde(antes, /POST .*\/(operations\/card-payments|movements)\b(?!\/search)/)).toHaveLength(
    0,
  );
  expect((await buscarMovimientos(page, motivo)).map((m) => m.id).sort()).toEqual(originales);

  await ir(page, 'reports');
  await page.getByRole('tab', { name: 'Explorador', exact: true }).click();
  const puntualidad = page.locator('[data-slot="explorador-puntualidad"]');
  await puntualidad.getByRole('button', { name: 'Matriz de puntualidad y registro', exact: true }).click();
  await puntualidad.getByRole('button', { name: 'Extractos de tarjeta', exact: true }).click();
  const selectorTarjeta = puntualidad.getByRole('combobox', { name: /Seleccionar opción/ });
  await selectorTarjeta.click();
  await page.getByRole('option', { name: nombre!, exact: true }).click();
  const matriz = puntualidad.locator('[data-slot="puntualidad-matriz"]');
  const tarjeta = matriz.getByRole('row', { name: new RegExp(nombre!) });
  await expect(tarjeta.getByRole('button', { name: /A tiempo.*1/ })).toBeVisible();
});
