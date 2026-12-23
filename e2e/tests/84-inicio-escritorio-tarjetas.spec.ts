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
    const lista = panel.getByRole('list', { name: 'Tarjetas por pagar' });
    const encabezado = panel.getByRole('heading', { name: 'Tarjetas por pagar' });
    await expect(encabezado).toBeVisible();
    await expect(panel.getByRole('link', { name: 'Ver cuentas' })).toHaveAttribute('href', '/accounts');
    await expect(
      lista.getByRole('listitem').filter({ hasText: 'Tarjeta ficticia muy larga de Escritorio' }),
    ).toHaveCount(nombres.length);
    for (const nombre of nombres) await expect(lista.getByText(nombre, { exact: true })).toBeAttached();
    await expect(lista.getByRole('listitem').filter({ hasText: nombres[1] }).locator('b')).toContainText(/USD\s+125/);
    await expect(lista.getByRole('listitem').filter({ hasText: nombres[0] }).locator('b')).toContainText(
      /COP\s+12[.,]345[.,]679/,
    );
    const medidas = await lista.evaluate((el) => {
      const panel = el.closest('section')!;
      return {
        altoLista: el.clientHeight,
        contenido: el.scrollHeight,
        anchoPanel: panel.clientWidth,
        altoPanel: panel.clientHeight,
        desbordeX: el.scrollWidth - el.clientWidth,
        desbordePanel: panel.scrollHeight - panel.clientHeight,
      };
    });
    expect(medidas.altoLista).toBeLessThanOrEqual(209);
    expect(medidas.contenido).toBeGreaterThan(medidas.altoLista + 80);
    expect(medidas.desbordeX).toBeLessThanOrEqual(1);
    expect(medidas.desbordePanel).toBeLessThanOrEqual(1);
    await lista.focus();
    await expect(lista).toBeFocused();
    const cabeceraAntes = (await encabezado.boundingBox())!.y;
    await lista.press('End');
    await expect
      .poll(() => lista.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight))
      .toBeLessThanOrEqual(1);
    expect((await encabezado.boundingBox())!.y).toBeCloseTo(cabeceraAntes, 1);
    await expect(lista.getByRole('listitem').last()).toBeInViewport({ ratio: 0.9 });
    await info.attach('medidas-tarjetas-' + width, {
      body: JSON.stringify(medidas),
      contentType: 'application/json',
    });
    await panel.screenshot({ path: info.outputPath('tarjetas-' + width + '.png') });
  }
  await page.setViewportSize({ width: 820, height: 1180 });
  await ir(page, 'dashboard?vista=resumen');
  const inicioTableta = page.locator('fin-inicio-tableta');
  await inicioTableta.getByRole('button', { name: 'Ir a Tarjetas por pagar', exact: true }).click();
  const desplegable = inicioTableta.getByRole('button', { name: 'Tarjetas por pagar', exact: true });
  if ((await desplegable.count()) && (await desplegable.getAttribute('aria-expanded')) === 'false') {
    await desplegable.click();
  }
  const tableta = inicioTableta.locator('[data-slot=tarjetas-por-pagar]');
  await expect(tableta.getByRole('listitem')).toHaveCount(5);
  await expect(tableta.getByRole('list')).not.toHaveAttribute('tabindex');
});
