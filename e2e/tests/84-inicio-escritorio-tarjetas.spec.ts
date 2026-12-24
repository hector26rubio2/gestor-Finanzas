import { apiUrl, identificadorDeCorrida, webUrl } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { hoy } from '../support/tablero';
import { ir } from '../support/ui';

test('Tarjetas por pagar en Inicio Escritorio mantiene el encabezado y solo desplaza la lista', async ({
  page,
  apiComo,
  semilla,
}, info) => {
  test.skip(
    !/^finanzas_e2e_inicio_escritorio_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
      [apiUrl, webUrl].some((url) => new URL(url).hostname !== 'localhost'),
    'Solo datos ficticios en un carril exclusivo',
  );
  const api = await apiComo('superadmin');
  const kinds = await api.exigir<{
    items: { kind: number; allowedEffects: number[]; allowedFlows: number[] }[];
  }>('GET', '/api/v1/movement-kinds');
  const compra = (Array.isArray(kinds) ? kinds : kinds.items).find((k) => k.kind === 20)!;
  const nombres: string[] = [];
  for (let i = 1; i <= 8; i++) {
    const name = 'Tarjeta ficticia muy larga de Escritorio número ' + i;
    const currency = i === 2 ? 'USD' : 'COP';
    const dinero = (amount: number) => ({ amount: String(amount), currency });
    const tasa = (rate: number) => ({ rate: String(rate) });
    const tarjeta = await api.exigir<{ id: string }>('POST', '/api/v1/cards', {
      name,
      currency,
      creditLimit: dinero(currency === 'USD' ? 20_000 : 90_000_000),
      cycle: { statementDay: 25, paymentDueDay: 9 + i },
      terms: {
        purchaseApr: tasa(0.28),
        cashAdvanceApr: tasa(0.32),
        internationalPurchaseApr: tasa(0.28),
        deferredDefaultApr: tasa(0.3),
        minimumPaymentRate: tasa(0.05),
        minimumPaymentFloor: dinero(currency === 'USD' ? 25 : 50_000),
        gracePeriodDays: 20,
      },
    });
    await api.exigir('POST', '/api/v1/movements', {
      date: hoy(),
      kind: compra.kind,
      effect: compra.allowedEffects[0],
      flow: compra.allowedFlows[0],
      amount: dinero((currency === 'USD' ? 123 : 12_345_678) + i),
      ...(currency === 'USD' ? { rate: '4150' } : {}),
      links: { card: tarjeta.id, category: semilla.catalogos.mercado },
      description: name,
      idempotencyKey: 'inicio-tarjetas-' + identificadorDeCorrida + '-' + i,
    });
    nombres.push(name);
  }

  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await ir(page, 'dashboard?vista=resumen');
    const panel = page.locator('fin-inicio-escritorio [data-slot=tarjetas-por-pagar]');
    const filas = panel.getByRole('listitem');
    await expect(panel.getByRole('heading', { name: 'Tarjetas por pagar' })).toBeVisible();
    await expect(panel.getByRole('link', { name: 'Ver cuentas' })).toHaveAttribute('href', '/accounts');
    await expect(filas).toHaveCount(4);
    await expect(panel.getByText(/^y \d+ más$/)).toBeVisible();
    const ocultas = Number((await panel.getByText(/^y \d+ más$/).textContent())!.match(/\d+/)![0]);
    expect(ocultas + 4).toBeGreaterThanOrEqual(nombres.length);
    await expect(filas.filter({ hasText: nombres[0] }).locator('b')).toContainText(/\$\s*12[.,]345[.,]679/);
    await expect(filas.filter({ hasText: nombres[1] }).locator('b')).toContainText(/US\$\s*125/);
    await expect
      .poll(() => panel.evaluate((el) => Math.max(el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight)))
      .toBeLessThanOrEqual(1);
    await panel.screenshot({ path: info.outputPath('tarjetas-' + width + '.png') });
  }
  await page.setViewportSize({ width: 820, height: 1180 });
  await ir(page, 'dashboard?vista=resumen');
  const tableta = page.locator('fin-inicio-tableta [data-slot=tarjetas-por-pagar]');
  await expect(tableta.getByRole('listitem')).toHaveCount(4);
  await expect(tableta.getByText(/^y \d+ más$/)).toBeVisible();
});
