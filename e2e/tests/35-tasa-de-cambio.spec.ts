import type { Locator, Page } from '@playwright/test';
import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { nombres } from '../support/semilla';
import { atajo, buscarMovimientos, dialogo, elegir, guardarMovimiento, ir } from '../support/ui';

const TASA_DE_HOY = '4123.456789';
const TASA_CORREGIDA = '3987.25';

const hoyEnBogota = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());

async function fijarTasaDeHoy(page: Page): Promise<void> {
  const { token } = (await (await page.request.get(`${apiUrl}/api/v1/auth/csrf`)).json()) as { token: string };
  const respuesta = await page.request.put(`${apiUrl}/api/v1/exchange-rates`, {
    headers: { 'X-CSRF-Token': token },
    data: { from: 'USD', to: 'COP', date: hoyEnBogota(), rate: TASA_DE_HOY },
  });
  expect(respuesta.status()).toBe(200);
}

async function abrirGastoEnDolares(page: Page): Promise<Locator> {
  await ir(page, 'movements');
  await atajo(page, 'n', 'g');
  const formulario = dialogo(page);
  await formulario.waitFor({ state: 'visible' });
  await elegir(formulario, 'Cuenta o tarjeta:', nombres.dolares);
  return formulario;
}

async function elegirDiaDelMesAnterior(page: Page, formulario: Locator, dia: number): Promise<void> {
  await formulario.getByRole('button', { name: 'Fecha' }).click();
  await page.getByRole('button', { name: /previous month/i }).click();
  await page
    .getByRole('gridcell', { name: String(dia), exact: true })
    .first()
    .click();
}

test.describe('Tasa de cambio del día', () => {
  test('TASA-01 precarga, avisa cuando no hay dato, corrige a mano y persiste', async ({ page, vigilancia }) => {
    const descripcion = `E2E tasa del dia ${identificadorDeCorrida}`;
    const dia = 10 + test.info().retry;
    await ir(page, 'movements');
    await fijarTasaDeHoy(page);

    let formulario = await abrirGastoEnDolares(page);
    const tasa = () => formulario.locator('input[name=exchangeRate]');
    const estado = () => formulario.getByTestId('estado-de-tasa');
    await expect(tasa()).toHaveValue('4.123,456789');
    await expect(estado()).toContainText('corregida a mano');

    await elegirDiaDelMesAnterior(page, formulario, dia);
    await expect(estado()).toContainText('solo entrega la tasa del día');
    await expect(tasa()).toHaveValue('');
    vigilancia.aceptarErroresEsperados();

    await tasa().fill('3987,25');
    const marca = vigilancia.marca();
    await formulario.getByTestId('guardar-tasa').click();
    await expect(estado()).toContainText('corregida a mano');
    expect(vigilancia.exitosasDesde(marca, /PUT .*exchange-rates/)).toHaveLength(1);

    await page.reload();
    formulario = await abrirGastoEnDolares(page);
    await expect(tasa()).toHaveValue('4.123,456789');
    await elegirDiaDelMesAnterior(page, formulario, dia);
    await expect(tasa()).toHaveValue('3.987,25');
    await expect(estado()).toContainText('corregida a mano');

    await expect(formulario.locator('input[name=amount]')).toHaveCount(0);
    await formulario.locator('input[name=originalAmount]').fill('10');
    await guardarMovimiento(page, vigilancia, {
      descripcion,
      selecciones: { 'Categoría:': nombres.mercado },
    });
    await expect.poll(async () => (await buscarMovimientos(page, descripcion)).length).toBe(1);
    const [guardado] = await buscarMovimientos(page, descripcion);
    expect(Number((guardado.amount as unknown as { rate: string }).rate)).toBe(Number(TASA_CORREGIDA));
  });
});
