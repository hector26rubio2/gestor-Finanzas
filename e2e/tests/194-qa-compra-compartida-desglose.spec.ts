import { apiUrl, carril, identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { ir, panelLateral } from '../support/ui';
import { hoy } from '../support/tablero';

const dinero = (amount: number) => ({ amount: String(amount), currency: 'COP' });
const fechaAnterior = () => {
  const fecha = new Date(hoy() + 'T12:00:00Z');
  fecha.setUTCDate(fecha.getUTCDate() - 1);
  return fecha.toISOString().slice(0, 10);
};
const compra = (card: string, person: string, category: string, description: string) => ({
  date: hoy(),
  kind: 20,
  effect: 2,
  flow: 2,
  amount: dinero(70_000),
  links: { card, counterparty: person, category },
  description,
  idempotencyKey: description,
});

test.describe('QA: compra compartida y conciliación de abono', () => {
  test.use({ viewport: { width: 2560, height: 1080 } });
  test.beforeEach(() => {
    test.skip(
      !/^finanzas_e2e[\w]*$/.test(carril.dbName) || new URL(apiUrl).hostname !== 'localhost' || carril.apiPort === 5198,
      'Solo un carril PostgreSQL sintético separado de la API habitual',
    );
  });
  test('un reparto existente no genera POST duplicado; una compra sin repartir muestra el 400 y permite reintentar', async ({
    page,
    apiComo,
    semilla,
    vigilancia,
  }) => {
    const api = await apiComo('superadmin');
    const marca = identificadorDeCorrida;
    const anterior = 'QA repartida ' + marca;
    const nueva = 'QA pendiente reparto ' + marca;
    for (const descripcion of [anterior, nueva]) {
      const cuerpo = compra(semilla.tarjeta, semilla.catalogos.persona, semilla.catalogos.mercado, descripcion);
      if (descripcion === anterior) {
        await api.exigir('POST', '/api/v1/operations/shared-purchases', {
          purchase: cuerpo,
          shares: [{ counterparty: semilla.catalogos.persona, basis: 1 }],
          description: descripcion,
        });
      } else {
        await api.exigir('POST', '/api/v1/movements', cuerpo);
      }
    }
    await ir(page, 'movements');
    const boton = () => page.locator('[data-tour=detalle-compartir]');
    const filasAnteriores = page
      .locator('[data-tour=movimientos-tabla]')
      .getByRole('row')
      .filter({ hasText: anterior });
    // El cargo que crea el reparto tiene la misma descripción, pero ninguna categoría.
    await filasAnteriores.filter({ hasText: 'Sin categoría' }).first().click();
    await expect(boton()).toHaveCount(0);
    await page
      .locator('[data-superficie=inspector]')
      .getByRole('button', { name: 'Cerrar panel', exact: true })
      .click();
    await filasAnteriores.filter({ hasText: 'Mercado' }).first().click();
    await expect(boton()).toBeVisible();
    const inicio = vigilancia.marca();
    await boton().click();
    await expect(page.locator('[data-superficie=inspector]').getByRole('status')).toContainText(
      'ya tiene un reparto registrado',
    );
    expect(vigilancia.escriturasDesde(inicio).filter((r) => r.ruta === '/api/v1/shared-purchases')).toHaveLength(0);
    await page
      .locator('[data-superficie=inspector]')
      .getByRole('button', { name: 'Cerrar panel', exact: true })
      .click();
    await page.getByText(nueva, { exact: true }).first().click();
    await expect(boton()).toBeVisible();
    await page.route('**/api/v1/shared-purchases', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      await route.fulfill({
        status: 400,
        contentType: 'application/problem+json',
        body: JSON.stringify({
          title: 'Solicitud inválida',
          status: 400,
          errors: { request: ['Reparto rechazado de prueba.'] },
        }),
      });
    });
    await boton().click();
    await expect(page.locator('[data-superficie=inspector]').getByRole('alert')).toContainText(
      'Reparto rechazado de prueba.',
    );
    vigilancia.aceptarErroresEsperados();
    await page.unroute('**/api/v1/shared-purchases');
    await boton().click();
    await expect(page.locator('[data-superficie=inspector]').getByRole('status')).toContainText(
      'Compra compartida registrada',
    );
    const repartos = await api.exigir<{ description: string }[]>('GET', '/api/v1/shared-purchases');
    expect(repartos.filter((r) => [anterior, nueva].includes(r.description))).toHaveLength(2);
  });

  test('el saldo a favor previo reconcilia la deuda y el desglose antes de abonar', async ({
    page,
    apiComo,
    semilla,
    vigilancia,
  }) => {
    const api = await apiComo('superadmin');
    const nombre = 'Visa QA conciliación ' + identificadorDeCorrida;
    const { id: tarjeta } = await api.exigir<{ id: string }>('POST', '/api/v1/cards', {
      name: nombre,
      currency: 'COP',
      creditLimit: dinero(10_000_000),
      cycle: { statementDay: 25, paymentDueDay: 10 },
      terms: {
        purchaseApr: { rate: '0' },
        cashAdvanceApr: { rate: '0' },
        internationalPurchaseApr: { rate: '0' },
        deferredDefaultApr: { rate: '0' },
        minimumPaymentRate: { rate: '0.05' },
        minimumPaymentFloor: dinero(0),
        gracePeriodDays: 20,
      },
      lastFour: '1234',
    });
    await api.exigir('POST', '/api/v1/operations/card-payments', {
      date: fechaAnterior(),
      amount: dinero(1_582_800),
      card: tarjeta,
      account: semilla.cuentas.ahorros,
      description: 'QA saldo a favor ' + identificadorDeCorrida,
    });
    await api.exigir('POST', '/api/v1/movements', {
      date: hoy(),
      kind: 20,
      effect: 2,
      flow: 2,
      amount: dinero(4_746_600),
      links: { card: tarjeta, category: semilla.catalogos.mercado },
      description: 'QA compra posterior ' + identificadorDeCorrida,
      installments: 1,
    });
    const estado = async () => api.exigir<{ debt: { amount: string } }>('GET', '/api/v1/cards/' + tarjeta + '/status');
    expect(Number((await estado()).debt.amount)).toBe(3_163_800);
    await ir(page, 'accounts');
    const main = page.locator('main');
    await main.getByPlaceholder('Nombre o terminación').fill(nombre);
    await page.getByRole('option', { name: new RegExp(nombre) }).click();
    await main.getByRole('button', { name: new RegExp('^Ver detalle: ' + nombre) }).click();
    const panel = panelLateral(page);
    await panel.getByRole('button', { name: 'Registrar abono', exact: true }).click();
    await expect(panel.locator('[data-tour=abono-reparto]')).toContainText(/3[.,]163[.,]800/);
    await expect(panel.locator('[data-tour=abono-reparto]')).not.toContainText(/4[.,]746[.,]600/);
    await panel.locator('[data-tour=abono-monto]').fill('3163800');
    await expect(panel.getByRole('button', { name: /Confirmar abono/ })).toBeEnabled();
    const marca = vigilancia.marca();
    await panel.getByRole('button', { name: /Confirmar abono/ }).click();
    await expect.poll(() => vigilancia.exitosasDesde(marca, /card-payments/).length).toBe(1);
    await expect.poll(async () => Number((await estado()).debt.amount)).toBe(0);
  });
  for (const cruzado of [false, true]) {
    test(
      cruzado
        ? 'abono COP a tarjeta USD conserva ambas monedas y exige equivalencia exacta'
        : 'abono USD conserva la moneda original y usa la tasa manual que la persona indica',
      async ({ page, apiComo, semilla, vigilancia }) => {
        const api = await apiComo('superadmin');
        const nombre = 'Visa QA abono ' + (cruzado ? 'COP a USD ' : 'USD ') + identificadorDeCorrida;
        const usd = (amount: number) => ({ amount: String(amount), currency: 'USD' });
        const { id: tarjeta } = await api.exigir<{ id: string }>('POST', '/api/v1/cards', {
          name: nombre,
          currency: 'USD',
          creditLimit: usd(2000),
          cycle: { statementDay: 25, paymentDueDay: 10 },
          terms: {
            purchaseApr: { rate: '0' },
            cashAdvanceApr: { rate: '0' },
            internationalPurchaseApr: { rate: '0' },
            deferredDefaultApr: { rate: '0' },
            minimumPaymentRate: { rate: '0.05' },
            minimumPaymentFloor: usd(0),
            gracePeriodDays: 20,
          },
          lastFour: '1235',
        });
        await api.exigir('POST', '/api/v1/movements', {
          date: hoy(),
          kind: 20,
          effect: 2,
          flow: 2,
          amount: usd(100.25),
          rate: '4000',
          rateAsOf: hoy(),
          links: { card: tarjeta, category: semilla.catalogos.mercado },
          description: 'QA compra USD ' + identificadorDeCorrida,
          installments: 1,
        });
        const estado = async () =>
          api.exigir<{ debt: { amount: string } }>('GET', '/api/v1/cards/' + tarjeta + '/status');
        expect(Number((await estado()).debt.amount)).toBe(100.25);
        await page.route('**/api/v1/exchange-rates?*', (route) =>
          route.fulfill({
            status: 422,
            contentType: 'application/problem+json',
            body: JSON.stringify({ status: 422, code: 'exchange_rate.date_unsupported', title: 'Sin tasa de prueba' }),
          }),
        );
        const origenId = cruzado ? semilla.cuentas.ahorros : semilla.cuentas.dolares;
        const saldoOrigen = async () => {
          const arranque = await api.exigir<{
            balances: { accounts: { account: { id: string }; balance: { amount: string } }[] };
          }>('GET', '/api/v1/bootstrap?asOf=' + hoy());
          return Number(arranque.balances.accounts.find((a) => a.account.id === origenId)!.balance.amount);
        };
        const saldoAntes = await saldoOrigen();
        await ir(page, 'accounts');
        const main = page.locator('main');
        await main.getByPlaceholder('Nombre o terminación').fill(nombre);
        await page.getByRole('option', { name: new RegExp(nombre) }).click();
        await main.getByRole('button', { name: new RegExp('^Ver detalle: ' + nombre) }).click();
        const panel = panelLateral(page);
        await panel.getByRole('button', { name: 'Registrar abono', exact: true }).click();
        await expect(panel.locator('[data-tour=abono-tasa]')).toBeVisible();
        await expect(panel.getByRole('button', { name: /Confirmar abono/ })).toBeDisabled();
        await panel.locator('[data-tour=abono-monto]').fill('100,25');
        await expect(panel.getByRole('button', { name: /Confirmar abono/ })).toBeDisabled();
        const origen = panel.getByRole('combobox', { name: 'Pagar desde' });
        await expect(origen).toHaveValue('Billetera USD · USD');
        if (cruzado) {
          await origen.fill('Ahorros principal');
          await page.getByRole('option', { name: /Ahorros principal/ }).click();
          await expect(origen).toHaveValue('Ahorros principal · COP');
          await panel.locator('[data-tour=abono-monto-origen]').fill('411024');
        }
        await panel.locator('[data-tour=abono-tasa]').fill('4100');
        if (cruzado) {
          await expect(panel.getByRole('button', { name: /Confirmar abono/ })).toBeDisabled();
          await expect(panel.locator('[data-slot=abono-conversion]')).toContainText(/411[.,]024/);
          await expect(panel.locator('[data-slot=abono-conversion]')).toContainText(/411[.,]025/);
          await panel.locator('[data-tour=abono-monto-origen]').fill('411025');
        }
        await expect(panel.getByRole('button', { name: /Confirmar abono/ })).toBeEnabled();
        vigilancia.aceptarErroresEsperados();
        const respuesta = page.waitForResponse(
          (r) => r.url().endsWith('/api/v1/operations/card-payments') && r.request().method() === 'POST',
        );
        await panel.getByRole('button', { name: /Confirmar abono/ }).click();
        const pago = await respuesta;
        expect(pago.ok(), await pago.text()).toBeTruthy();
        // El cliente web negocia el cifrado del payload de respuesta; consulta el libro
        // mediante el cliente API autorizado, sin intentar interpretar el sobre cifrado.
        const { items: legs } = await api.exigir<{
          items: {
            amount: {
              original: { amount: string; currency: string };
              base: { amount: string; currency: string };
              rate: string;
            };
          }[];
        }>('POST', '/api/v1/movements/search', { filter: { text: 'Abono a ' + nombre }, page: { page: 1, size: 20 } });
        expect(legs).toHaveLength(2);
        for (const leg of legs) {
          const origenCOP = cruzado && leg.amount.original.currency === 'COP';
          expect(leg.amount.original.currency).toBe(origenCOP ? 'COP' : 'USD');
          expect(Number(leg.amount.original.amount)).toBe(origenCOP ? 411025 : 100.25);
          expect(leg.amount.base.currency).toBe('COP');
          expect(Number(leg.amount.base.amount)).toBe(411025);
          expect(Number(leg.amount.rate)).toBe(origenCOP ? 1 : 4100);
        }
        expect(legs.map((leg) => leg.amount.original.currency).sort()).toEqual(
          cruzado ? ['COP', 'USD'] : ['USD', 'USD'],
        );
        await expect.poll(async () => Number((await estado()).debt.amount)).toBe(0);
        await expect.poll(async () => saldoAntes - (await saldoOrigen())).toBe(cruzado ? 411025 : 100.25);
      },
    );
  }
});
