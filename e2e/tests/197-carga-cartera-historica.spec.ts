import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { apiUrl, webUrl } from '../support/entorno';
import { iniciarApiComo, paginaComo } from '../support/roles';
import { MovementKind } from '../../src/app/core/utils/movement-kinds';

test('Compra de cartera V1: plantilla, dos patas neutrales, vista previa y aplicación idempotente', async ({
  browser,
}) => {
  test.setTimeout(180000);
  test.skip(
    !/^finanzas_e2e_cartera_\d+$/.test(process.env.E2E_DB_NAME ?? ''),
    'Requiere PostgreSQL descartable de compra de cartera',
  );
  for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
  const api = await iniciarApiComo('superadmin');
  const session = await api.exigir<{ organization: { id: string } }>('GET', '/api/v1/session');
  await api.exigir('PUT', '/api/v1/superadmin/feature-flags/import', {
    organizationId: session.organization.id,
    userId: null,
    isEnabled: true,
  });
  const sufijo = Date.now().toString(36);
  const origen = 'Origen COP cartera ' + sufijo,
    destino = 'Destino USD cartera ' + sufijo;
  const descripcion = 'E2E cartera histórica ' + sufijo;
  const doc = {
    schemaVersion: 1,
    baseCurrency: 'COP',
    cards: [
      {
        ref: 'c1',
        name: origen,
        currency: 'COP',
        creditLimit: '5000000',
        statementDay: 8,
        paymentDueDay: 25,
        purchaseApr: '0.2',
      },
      {
        ref: 'c2',
        name: destino,
        currency: 'USD',
        creditLimit: '5000',
        statementDay: 8,
        paymentDueDay: 25,
        purchaseApr: '0.2',
      },
    ],
    movements: [
      {
        ref: 'compra',
        date: '2026-01-01',
        kind: 'CardPurchase',
        effect: 'Expense',
        flow: 'Outflow',
        amount: '1000000',
        currency: 'COP',
        cardRef: 'c1',
        description: descripcion + ' compra anterior',
      },
      {
        ref: 'origen',
        date: '2026-01-02',
        kind: 'CardPayment',
        effect: 'Neutral',
        flow: 'Inflow',
        amount: '400000',
        currency: 'COP',
        operationRef: 'cartera',
        cardRef: 'c1',
        description: descripcion + ' pago origen',
      },
      {
        ref: 'destino',
        date: '2026-01-02',
        kind: 'CardBalanceTransfer',
        effect: 'Neutral',
        flow: 'Outflow',
        amount: '100',
        currency: 'USD',
        rate: '4000',
        operationRef: 'cartera',
        cardRef: 'c2',
        purchaseApr: '0',
        installments: 12,
        cardBucket: 'BalanceTransfer',
        balanceTransferCutoff: '2026-01-02',
        sourceOutstanding: '1000000',
        description: descripcion + ' cargo destino',
      },
    ],
  };
  const consultarTarjetas = async () => {
    const datos = await api.exigir<Array<{ id: string; name: string }>>('GET', '/api/v1/cards');
    return datos.filter((x) => [origen, destino].includes(x.name));
  };
  const consultarMovimientos = async () => {
    return (
      await api.exigir<{
        items: {
          kind: number;
          effect: number;
          amount: { original: { amount: string; currency: string }; base: { amount: string; currency: string } };
        }[];
      }>('POST', '/api/v1/movements/search', { page: { page: 1, size: 20 }, filter: { text: descripcion } })
    ).items;
  };
  const { page, cerrar } = await paginaComo(browser, 'superadmin', 'block');
  const boton = (name: string) => page.getByRole('button', { name, exact: true });
  try {
    await page.setViewportSize({ width: 2560, height: 1080 });
    await page.goto('/import');
    await boton('Pegar datos').click();
    await boton('Lote JSON').click();
    const ayuda = page.locator('[data-slot=ayuda-cartera-historica]');
    await expect(ayuda).toBeVisible();
    await ayuda.locator('summary').click();
    const [descarga] = await Promise.all([
      page.waitForEvent('download'),
      ayuda.getByRole('button', { name: 'JSON · cartera de tarjeta' }).click(),
    ]);
    const plantilla = JSON.parse(readFileSync((await descarga.path())!, 'utf8'));
    expect(plantilla.movements).toEqual([
      expect.objectContaining({ kind: 'CardBalanceTransfer', effect: 'Neutral', amount: '', sourceOutstanding: '' }),
      expect.objectContaining({ kind: 'CardPayment', effect: 'Neutral', amount: '' }),
    ]);
    expect(plantilla.movements[0].operationRef).toBe(plantilla.movements[1].operationRef);
    await ayuda.locator('summary').click();

    const agregar = async () => {
      await page.getByRole('textbox', { name: 'Datos para pegar' }).fill(JSON.stringify(doc));
      const esperando = page.waitForResponse(
        (r) => r.url().includes('/me/import/preview') && r.request().method() === 'POST',
      );
      await boton('Agregar datos').click();
      const previa = await esperando;
      expect(previa.ok()).toBe(true);
    };
    await agregar();
    await expect(boton('Confirmar importación')).toBeEnabled();
    expect(await consultarTarjetas()).toEqual([]);
    expect(await consultarMovimientos()).toEqual([]);
    await boton('Tabla').click();
    const tabla = page.getByRole('region', { name: 'Registros y relaciones del lote' });
    const cargo = tabla.getByRole('row').filter({ hasText: descripcion + ' cargo destino' });
    await expect(cargo).toContainText('Compra de cartera');
    await expect(cargo).toContainText(origen);
    await expect(cargo).toContainText(destino);
    await expect(cargo).toContainText('USD');
    const pago = tabla.getByRole('row').filter({ hasText: descripcion + ' pago origen' });
    await expect(pago).toContainText('Compra de cartera vinculada');
    await expect(pago).toContainText('COP');

    await boton('Confirmar importación').click();
    const [confirmacion] = await Promise.all([
      page.waitForResponse((r) => new URL(r.url()).pathname.endsWith('/me/import') && r.request().method() === 'POST'),
      boton('Importar').click(),
    ]);
    expect(confirmacion.ok()).toBe(true);
    await expect(page.getByRole('status').filter({ hasText: /^Carga completada/ })).toBeVisible();
    const tarjetas = await consultarTarjetas();
    expect(tarjetas).toHaveLength(2);
    for (const [nombre, saldo, moneda] of [
      [origen, '600000', 'COP'],
      [destino, '100', 'USD'],
    ]) {
      const id = tarjetas.find((t) => t.name === nombre)!.id;
      const estado = await api.exigir<{ debt: { amount: string; currency: string } }>(
        'GET',
        '/api/v1/cards/' + id + '/status',
      );
      expect(estado.debt.currency).toBe(moneda);
      expect(Number(estado.debt.amount)).toBe(Number(saldo));
    }
    const movs = await consultarMovimientos();
    expect(movs).toHaveLength(3);
    expect(movs.filter((m) => m.effect === 2).map((m) => Number(m.amount.base.amount))).toEqual([1000000]);
    expect(movs.find((m) => m.kind === MovementKind.cardBalanceTransfer)?.effect).toBe(0);
    expect(movs.find((m) => m.kind === MovementKind.cardPayment)?.effect).toBe(0);

    await boton('Pegar datos').click();
    await boton('Lote JSON').click();
    await agregar();
    await expect(page.getByText(/Esta carga ya se aplicó/).first()).toBeVisible();
    await expect(boton('Confirmar importación')).toHaveCount(0);
    expect(await consultarTarjetas()).toHaveLength(2);
    expect(await consultarMovimientos()).toHaveLength(3);
  } finally {
    await cerrar();
  }
});
