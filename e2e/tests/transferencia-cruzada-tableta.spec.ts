import { expect, test } from '../support/fixtures';
import { identificadorDeCorrida } from '../support/entorno';
import { elegir, ir } from '../support/ui';
import { nombres } from '../support/semilla';

interface PataPersistida {
  id: string;
  date: string;
  links: { operation?: string };
  amount: {
    original: { amount: string; currency: string };
    base: { amount: string; currency: string };
    rate: string;
    rateAsOf: string;
  };
}

test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true });
test('transferencia COP/USD desde el formulario Tablet conserva ambas patas y reversa', async ({
  page,
  apiComo,
  vigilancia,
}) => {
  const api = await apiComo('superadmin');
  await ir(page, 'movements');
  await page.locator('[data-tour=nuevo-movimiento]').click();
  const form = page.locator('[data-slot=formulario-de-movimiento]');
  const hoja = page.locator('[data-superficie=hoja]').filter({ has: form });
  await hoja.getByRole('tab', { name: 'Gasto', exact: true }).tap();
  await elegir(form.locator('[data-tour=form-operacion]'), 'Tipo', /Transferencia a otra cuenta/);
  await elegir(form.locator('[data-tour=form-cuenta]'), 'Cuenta de origen', nombres.ahorros);
  await elegir(form.locator('[data-tour=form-cuenta-destino]'), 'Cuenta destino', nombres.dolares);
  const monto = form.locator('input[name=amount]');
  const destino = form.locator('input[name=destinationAmount]');
  const tasa = form.locator('input[name=destinationRate]');
  await expect(destino).toBeVisible();
  await expect(tasa).toBeVisible();
  await monto.fill('400000');
  await destino.fill('100');
  await tasa.fill('4000');
  const nombre = 'Transfer FX tablet ' + identificadorDeCorrida;
  await form.locator('input[name=description]').fill(nombre);
  const respuesta = page.waitForResponse(
    (r) => r.url().endsWith('/api/v1/operations/transfers') && r.request().method() === 'POST',
  );
  await hoja.getByRole('button', { name: /Guardar movimiento/ }).click();
  const post = await respuesta;
  expect(post.status()).toBeLessThan(300);
  await expect(form).toBeHidden();
  await page.reload();
  // El navegador cifra el cuerpo; verificar el asiento por API sin desactivar esa protección.
  const resultado = await api.exigir<{ items: PataPersistida[] }>('POST', '/api/v1/movements/search', {
    page: { page: 1, size: 20 },
    filter: { text: nombre },
  });
  expect(resultado.items).toHaveLength(2);
  const a = resultado.items.find((m) => m.amount.original.currency === 'COP');
  const b = resultado.items.find((m) => m.amount.original.currency === 'USD');
  if (!a || !b) throw new Error('No se encontraron las dos patas COP/USD.');
  expect(Number(a.amount.original.amount)).toBe(400000);
  expect(Number(b.amount.original.amount)).toBe(100);
  expect(Number(a.amount.base.amount)).toBe(400000);
  expect(Number(b.amount.base.amount)).toBe(400000);
  expect(Number(b.amount.rate)).toBe(4000);
  expect(b.amount.rateAsOf).toBe(b.date);
  expect(a.links.operation).toBe(b.links.operation);
  await api.exigir('POST', '/api/v1/movements/' + a.id + '/reversal', { date: a.date });
  expect((await api.exigir('GET', '/api/v1/movements/' + b.id)).reversedBy).toBeTruthy();
  expect(vigilancia.fallosDeRed.filter((f) => !f.includes('exchange-rates'))).toEqual([]);
  vigilancia.aceptarErroresEsperados(); // proveedor de tasa sin dato en entorno aislado; se introdujo tasa manual
});
