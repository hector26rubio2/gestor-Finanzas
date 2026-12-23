import { expect, test } from '../support/fixtures';
import { identificadorDeCorrida } from '../support/entorno';
import { dialogo, ir } from '../support/ui';

test('reversión conserva historial, no infla flujos y mantiene signo de entrada en móvil', async ({
  page,
  apiComo,
}) => {
  const api = await apiComo('superadmin');
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());
  const nombre = 'Cuenta flujos activos ' + identificadorDeCorrida;
  const cuenta = await api.exigir('POST', '/api/v1/accounts', { name: nombre, kind: 3, currency: 'COP' });
  const mover = (monto: number, kind: 1 | 2, descripcion: string) =>
    api.exigir('POST', '/api/v1/movements', {
      date,
      kind,
      effect: kind,
      flow: kind,
      amount: { amount: String(monto), currency: 'COP' },
      links: { account: cuenta.id },
      description: descripcion,
      idempotencyKey: descripcion + identificadorDeCorrida,
    });
  await mover(3000000, 1, 'Entrada activa');
  await mover(800000, 2, 'Gasto activo');
  const anulado = await mover(32345, 2, 'Gasto anulado ' + identificadorDeCorrida);
  const reversa = await api.exigir('POST', '/api/v1/movements/' + anulado.id + '/reversal', { date });
  const historico = await api.exigir('POST', '/api/v1/movements/search', {
    filter: { accounts: [cuenta.id] },
    page: { page: 1, size: 10 },
  });
  expect(historico.total).toBe(4);
  expect(historico.totals.activeCount).toBe(2);
  expect(Number(historico.totals.cashIn.amount)).toBe(3000000);
  expect(Number(historico.totals.cashOut.amount)).toBe(800000);
  expect(Number(historico.totals.cashNet.amount)).toBe(2200000);
  expect(historico.items.map((m: { id: string }) => m.id)).toEqual(expect.arrayContaining([anulado.id, reversa.id]));

  await page.setViewportSize({ width: 390, height: 844 });
  await ir(page, 'movements?cuenta=' + cuenta.id);
  await expect(page.locator('[data-slot=entradas-de-cuentas]')).toHaveText(/COP\s+3[.,]000[.,]000/);
  await expect(page.locator('[data-slot=salidas-de-cuentas]')).toHaveText(/COP\s+800[.,]000/);
  await expect(page.locator('[data-slot=neto-de-cuentas]')).toHaveText(/COP\s+2[.,]200[.,]000/);
  await expect(page.locator('[data-slot=fila-de-movimiento]')).toHaveCount(4);
  const filaDeReversa = page.locator('[data-slot=fila-de-movimiento]').filter({ hasText: reversa.description });
  await expect(filaDeReversa.locator('.text-success').last()).toContainText(/\+COP\s+32[.,]345/);

  await ir(page, 'dashboard?vista=resumen');
  const reciente = page.locator('[data-slot=recientes-lista] button').filter({ hasText: reversa.description });
  await expect(reciente.locator('.text-success').last()).toContainText(/\+COP\s+32[.,]345/);

  await ir(page, 'accounts');
  const filaCuenta = page
    .locator('[data-slot=lista-de-cuentas] [data-slot=seleccionar-tarjeta]')
    .filter({ hasText: nombre });
  await expect(filaCuenta).toBeVisible();
  await filaCuenta.click();
  const detalle = page.locator('[data-slot=movimientos-recientes]');
  await expect(detalle).toBeVisible();
  await expect(
    detalle.locator('fin-fila-clasificada').filter({ hasText: reversa.description }).locator('.text-success').last(),
  ).toContainText(/\+COP\s+32[.,]345/);
  await page.getByRole('button', { name: 'Cerrar panel', exact: true }).click();
  await expect(detalle).toBeHidden();
  const recienteCuenta = page
    .locator('[data-slot=ultimos-movimientos] button')
    .filter({ hasText: reversa.description });
  await expect(recienteCuenta.locator('.text-success').last()).toContainText(/\+COP\s+32[.,]345/);
});

test('nuevo movimiento móvil abre Gasto en el monto y limpia solo el error al editarlo', async ({
  page,
  vigilancia,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ir(page, 'movements');
  await page.getByRole('button', { name: 'Nuevo movimiento', exact: true }).first().click();
  const formulario = dialogo(page);
  await expect(formulario).toBeVisible();
  const monto = formulario.locator('input[name=amount]');
  await expect(monto).toBeFocused();
  await expect(formulario.getByRole('tab', { name: 'Gasto', exact: true })).toHaveAttribute('aria-selected', 'true');
  const descripcion = formulario.locator('input[name=description]');
  await descripcion.fill('Borrador sin guardar');
  await monto.fill('0');
  const marca = vigilancia.marca();
  await formulario.locator('button[type=submit]').click();
  await expect(monto).toHaveAttribute('aria-invalid', 'true');
  await expect(descripcion).not.toHaveAttribute('aria-invalid', 'true');
  await expect(formulario.getByRole('alert').filter({ hasText: 'El monto debe ser mayor a 0.' })).toBeVisible();
  await monto.fill('12345');
  await expect(monto).not.toHaveAttribute('aria-invalid', 'true');
  await expect(formulario.getByText('El monto debe ser mayor a 0.')).toHaveCount(0);
  await expect(descripcion).toHaveValue('Borrador sin guardar');
  expect(vigilancia.escriturasDesde(marca)).toEqual([]);
});

test('Cuenta sin actividad en Ultrawide muestra estado vacío sin barras ficticias', async ({ page, apiComo }) => {
  const api = await apiComo('superadmin');
  const nombre = 'Cuenta sin actividad ' + identificadorDeCorrida;
  await api.exigir('POST', '/api/v1/accounts', { name: nombre, kind: 3, currency: 'COP' });
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'accounts');
  const selector = page.locator('[data-slot=cuentas-ultra] fin-selector-de-cuentas');
  await selector.getByPlaceholder('Nombre o terminación').fill(nombre);
  await page.getByRole('option', { name: new RegExp(nombre) }).click();
  const detalle = page.locator('[data-slot=cuentas-ultra] [data-slot=zona-detalle]');
  await expect(detalle).toHaveAttribute('aria-label', nombre);
  const grafica = detalle.locator('[data-slot=grafica-de-saldo]');
  await expect(grafica.getByRole('status')).toHaveText('No hay movimientos para mostrar.');
  await expect(grafica.locator('[data-slot=silueta-grafica]')).toHaveCount(0);
  await expect(grafica.locator('fin-chart')).toHaveCount(0);
  await expect(grafica).toBeVisible();
  await expect(detalle.locator('[data-slot=titulo-de-movimientos]')).toBeVisible();
});
