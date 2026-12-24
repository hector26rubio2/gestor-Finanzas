import { expect, test } from '../support/fixtures';
import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { nombres } from '../support/semilla';
import { buscarMovimientos, ir } from '../support/ui';
import { hoy } from '../support/tablero';

test('abono de obligación USD conserva moneda nativa y convierte a base con tasa explícita de la fecha', async ({
  page,
  apiComo,
  semilla,
  vigilancia,
}) => {
  expect(new URL(apiUrl).hostname).toBe('localhost');
  const api = await apiComo('superadmin');
  const persona = 'Entidad extranjera ' + identificadorDeCorrida;
  const concepto = 'Préstamo USD ' + identificadorDeCorrida;
  const motivo = 'Pago de obligación en dólares ' + identificadorDeCorrida;
  const fecha = hoy();
  const creada = await api.exigir<{ id: string }>('POST', '/api/v1/people', { displayName: persona });
  const prestamo = await api.exigir<{ obligation: { id: string } }>('POST', '/api/v1/loans', {
    date: fecha,
    direction: 2,
    counterparty: creada.id,
    amount: { amount: '100', currency: 'USD' },
    account: semilla.cuentas.dolares,
    product: 0,
    description: concepto,
    rate: '4000',
    rateAsOf: fecha,
    idempotencyKey: 'obligacion-usd-' + identificadorDeCorrida,
  });
  await api.exigir('PUT', '/api/v1/exchange-rates', { from: 'USD', to: 'COP', date: fecha, rate: '4100' });

  await ir(page, 'people');
  const fila = page.locator('[data-slot=fila-de-persona]').filter({ hasText: persona }).first();
  await expect(fila).toBeVisible();
  await fila.click();
  await page.locator('main').getByRole('button', { name: 'Ver detalle', exact: true }).click();
  const inspector = page.locator('[data-slot=inspector-persona-ultra]');
  const deuda = inspector.locator('[data-tour=persona-prestamo-detalle]').filter({ hasText: concepto });
  await expect(deuda).toBeVisible();
  await deuda.click();
  await inspector.getByRole('button', { name: 'Abonar', exact: true }).click();
  const pago = page
    .locator('form')
    .filter({ has: page.locator('[data-slot=tasa-abono-deuda]') })
    .last();
  await expect(pago).toBeVisible();
  await expect(pago.getByTestId('abono-pendiente')).toContainText('US$');
  await expect(pago.getByTestId('abono-saldo-disponible')).toContainText('US$');
  await expect(pago.locator('[data-tour=form-abono-cuenta] [data-slot=select-trigger]')).toContainText(nombres.dolares);
  const tasa = pago.locator('[data-slot=tasa-abono-deuda] input');
  await expect(tasa).toHaveValue('4100');
  await pago.locator('[data-tour=form-abono-monto] input').fill('25');
  await pago.locator('[data-tour=form-abono-nota] input').fill(motivo);
  await tasa.clear();
  const guardar = pago.locator('[data-tour=form-abono-guardar]');
  await expect(guardar).toBeDisabled();
  const marca = vigilancia.marca();
  await tasa.fill('4200.25');
  await expect(pago.getByTestId('abono-equivalente-base')).toContainText(/105[.,]006/);
  await guardar.click();
  await expect.poll(() => vigilancia.exitosasDesde(marca, /POST .*obligations.*payments/).length).toBe(1);

  const movimientos = await buscarMovimientos(page, motivo);
  expect(movimientos).toHaveLength(1);
  expect(movimientos[0]).toMatchObject({
    amount: {
      original: { amount: '25.00', currency: 'USD' },
      base: { amount: '105006', currency: 'COP' },
      rate: '4200.25',
      rateAsOf: fecha,
    },
    links: { account: semilla.cuentas.dolares, obligation: prestamo.obligation.id },
  });
  const obligaciones = await api.exigir('GET', '/api/v1/obligations');
  expect(obligaciones.find((o: { id: string }) => o.id === prestamo.obligation.id)?.totalOutstanding).toMatchObject({
    amount: '75.00',
    currency: 'USD',
  });
});
