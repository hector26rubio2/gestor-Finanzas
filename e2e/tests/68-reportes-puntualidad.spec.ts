import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

const mesConDatos = (hoy: Date) =>
  new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - 2, 1)).toISOString().slice(0, 7);

test('Reportes Ultrawide concilia puntualidad de cobros, pagos, recuperación y demora de registro', async ({
  page,
}) => {
  page.setDefaultTimeout(10_000);
  const mes = mesConDatos(new Date());
  const fecha = (dia: number) => mes + '-' + String(dia).padStart(2, '0');
  const dinero = (amount: string, currency = 'COP') => ({ amount, currency });
  const abono = (id: string, dia: number, monto: number, moneda: string) => ({
    id,
    type: 4,
    date: fecha(dia),
    principalDelta: dinero(String(-monto), moneda),
    movement: 'movimiento-' + id,
  });
  const obligacion = (
    id: string,
    direccion: number,
    persona: string,
    vencimiento: number,
    capital: number,
    moneda: string,
    pago?: { dia: number; monto: number },
  ) => ({
    id,
    direction: direccion,
    counterparty: { id: persona, name: persona },
    currency: moneda,
    openedOn: fecha(1),
    dueOn: fecha(vencimiento),
    description: 'Obligación sintética ' + id,
    status: 1,
    totalOutstanding: dinero('999999', moneda),
    interestPolicies: [],
    terms: null,
    entries: [
      { id: id + '-apertura', type: 1, date: fecha(1), principalDelta: dinero(String(capital), moneda) },
      ...(pago ? [abono(id + '-pago', pago.dia, pago.monto, moneda)] : []),
    ],
  });
  const cobranzas = [
    obligacion('cobro-tardio', 1, 'Alicia demo', 10, 100_000, 'COP', { dia: 13, monto: 100_000 }),
    obligacion('cobro-al-dia', 1, 'Alicia demo', 20, 60_000, 'COP', { dia: 18, monto: 60_000 }),
    obligacion('cobro-pendiente', 1, 'Alicia demo', 23, 40_000, 'COP'),
    { ...obligacion('sin-soporte', 1, 'Sin soporte demo', 24, 80_000, 'COP'), entries: [] },
    obligacion('cobro-usd', 1, 'Cliente USD demo', 22, 100, 'USD', { dia: 20, monto: 25 }),
    obligacion('pago-propio', 2, 'Proveedor demo', 18, 120_000, 'COP', { dia: 25, monto: 120_000 }),
  ];
  const movimiento = (id: string, categoria: string, createdAt: string | null, recurrence?: string) => ({
    id,
    date: fecha(10),
    kind: 1,
    effect: 1,
    flow: 1,
    origin: 0,
    description: categoria + ' (ficticio)',
    createdAt,
    amount: { base: dinero('90000'), original: dinero('90000'), rate: '1', rateAsOf: fecha(10) },
    links: { category: id, ...(recurrence ? { recurrence } : {}) },
    linkNames: { category: { id, name: categoria } },
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
  });
  const movimientos = [
    movimiento('registro-utc', 'Nómina', fecha(14) + 'T04:30:00Z', 'rec-demo'),
    movimiento('registro-sin-sello', 'Ingreso sin sello', null),
  ];
  await page.route('**/api/v1/obligations', (route) => route.fulfill({ json: cobranzas }));
  await page.route('**/api/v1/recurrences', (route) =>
    route.fulfill({ json: [{ id: 'rec-demo', name: 'Nómina demo', materializedOccurrences: [fecha(10)] }] }),
  );
  await page.route('**/api/v1/movements/search', (route) =>
    route.fulfill({ json: { items: movimientos, total: movimientos.length, page: 1, size: 100, hasNext: false } }),
  );

  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'reports');
  await page.getByRole('tab', { name: 'Explorador', exact: true }).click();
  const panel = page.locator('[data-slot="explorador-puntualidad"]');
  await panel.getByRole('button', { name: 'Matriz de puntualidad y registro', exact: true }).click();
  const matriz = panel.locator('[data-slot="puntualidad-matriz"]');
  const detalle = panel.locator('[data-slot="puntualidad-detalle"]');
  const cobros = matriz.getByRole('row', { name: /Alicia demo/ });
  await expect(cobros.getByRole('button', { name: /A tiempo.*1/ })).toBeVisible();
  await expect(cobros.getByRole('button', { name: /Pendiente.*1/ })).toBeVisible();
  const tarde = cobros.getByRole('button', { name: /1[-\u2013]7 días.*1/ });
  await expect(tarde).toBeVisible();
  await tarde.press('Enter', { timeout: 10_000 });
  await expect(tarde).toHaveAttribute('aria-pressed', 'true');
  await expect(detalle.locator('tbody tr')).toHaveCount(1);
  await expect(detalle.locator('tbody td').nth(0)).toHaveText(fecha(10));
  await expect(detalle.locator('tbody td').nth(1)).toHaveText(fecha(13));
  await expect(detalle.locator('tbody td').nth(3)).toHaveText('3');
  await cobros.getByRole('button', { name: /Pendiente.*1/ }).click();
  await expect(detalle.locator('tbody td').nth(1)).toHaveText(/^[-\u2013\u2014]$/);
  await expect(detalle.locator('tbody td').nth(4)).toContainText('40.000');
  await expect(
    matriz.getByRole('row', { name: /Sin soporte demo/ }).getByRole('button', { name: /Sin confirmar.*1/ }),
  ).toBeVisible();

  await panel.getByText('Ver cronograma', { exact: true }).click();
  const cronograma = panel.locator('[data-slot="puntualidad-cronograma"]');
  await expect(cronograma).toBeVisible();
  await expect(
    cronograma.locator('[aria-label*="Alicia demo"]').filter({ has: page.locator('span.rounded-full') }),
  ).toHaveCount(2);
  await expect(
    cronograma.locator('[aria-label*="Alicia demo"]').filter({ hasNot: page.locator('span.rounded-full') }),
  ).toHaveCount(1);
  await expect(cronograma.locator('[aria-label*="' + fecha(10) + '"][aria-label*="' + fecha(13) + '"]')).toHaveCount(1);

  await panel.getByText('Ver cohortes de recuperación', { exact: true }).click();
  const cohorte = panel.locator('[data-slot="puntualidad-cohortes"]');
  const pesos = cohorte.getByRole('row', { name: new RegExp('COP ' + mes) });
  const dolares = cohorte.getByRole('row', { name: new RegExp('USD ' + mes) });
  await expect(pesos).toContainText('200.000');
  await expect(pesos.locator('td').nth(1)).toHaveText(/80\s*%/);
  await expect(dolares.locator('td').nth(1)).toHaveText(/25\s*%/);
  await expect(cohorte.locator('tbody tr')).toHaveCount(2);
  await expect(panel.getByText(/1 obligaciones no tienen trazabilidad/)).toBeVisible();

  await panel.getByRole('button', { name: 'Mis pagos', exact: true }).click();
  await expect(panel.getByText(/cuotas de tarjetas sin pago asociado/i)).toBeVisible();
  await expect(matriz.getByRole('row', { name: /Alicia demo/ })).toHaveCount(0);
  await matriz
    .getByRole('row', { name: /Proveedor demo/ })
    .getByRole('button', { name: /1[-\u2013]7 días.*1/ })
    .click();
  await expect(detalle.locator('tbody td').nth(0)).toHaveText(fecha(18));
  await expect(detalle.locator('tbody td').nth(1)).toHaveText(fecha(25));
  await expect(detalle.locator('tbody td').nth(3)).toHaveText('7');

  await panel.getByRole('button', { name: 'Demora de registro', exact: true }).click();
  await expect(panel.getByText(/no demuestra una falla de sincronización/)).toBeVisible();
  await matriz
    .getByRole('row', { name: /Nómina demo/ })
    .getByRole('button', { name: /1[-\u2013]7 días.*1/ })
    .click();
  await expect(detalle.locator('tbody td').nth(0)).toHaveText(fecha(10));
  await expect(detalle.locator('tbody td').nth(1)).toHaveText(fecha(10));
  await expect(detalle.locator('tbody td').nth(2)).toHaveText(fecha(13));
  await expect(detalle.locator('tbody td').nth(3)).toHaveText('3');
  await expect(
    matriz.getByRole('row', { name: /Ingreso sin sello/ }).getByRole('button', { name: /Sin confirmar.*1/ }),
  ).toBeVisible();

  const grafica = panel.locator('[data-slot="puntualidad-dos-puntos"]');
  await expect(grafica.locator('fin-chart canvas, fin-chart svg').first()).toBeVisible();
  await expect(grafica.getByRole('listitem').filter({ hasText: 'Fecha contable' })).toBeVisible();
  await expect(grafica.getByRole('listitem').filter({ hasText: 'Fecha de registro' })).toBeVisible();
  await grafica.getByRole('button', { name: /ver.*tabla|mostrar.*tabla/i }).click();
  const tablaGrafica = grafica.getByRole('table');
  await expect(tablaGrafica.getByRole('row', { name: /Nómina demo/ })).toContainText(fecha(10));
  await expect(tablaGrafica.getByRole('row', { name: /Nómina demo/ })).toContainText(fecha(13));
  await expect(tablaGrafica.getByRole('row', { name: /Nómina demo/ })).toContainText('+3');
  await expect(tablaGrafica.getByRole('row', { name: /Ingreso sin sello/ })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});
