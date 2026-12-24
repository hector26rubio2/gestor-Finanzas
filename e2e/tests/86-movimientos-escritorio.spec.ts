import { expect, test } from '../support/fixtures';
import { apiUrl } from '../support/entorno';
import { hoy } from '../support/tablero';
import { desplegarCompromisos, detalleAcoplado, elegir, ir } from '../support/ui';

test('Movimientos conserva tabla, filtros, semanas y carruseles en Escritorio y Ultrawide', async ({
  page,
  apiComo,
  semilla,
}) => {
  test.skip(
    !/^finanzas_e2e_movimientos_escritorio_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
      new URL(apiUrl).hostname !== 'localhost',
    'Solo con datos ficticios en base local aislada',
  );
  page.setDefaultTimeout(7000);
  const api = await apiComo('superadmin');
  for (let i = 0; i < 6; i++) {
    await api.exigir('POST', '/api/v1/recurrences', {
      name: 'Compromiso ficticio de Escritorio ' + (i + 1),
      movementTemplate: 2,
      amount: { amount: '20000', currency: 'COP' },
      target: { account: semilla.cuentas.ahorros },
      schedule: { frequency: 1, interval: 1, start: hoy(), end: null, dayOfMonth: null, dayOfWeek: null },
    });
  }
  const nombreCuenta = 'Cuenta de pruebas con un nombre deliberadamente largo para comprobar su lectura';
  const cuenta = await api.exigir<{ account: { id: string } }>('POST', '/api/v1/accounts/with-opening', {
    account: { name: nombreCuenta, kind: 3, currency: 'COP', institution: 'Banco de pruebas' },
    openingBalance: { amount: '600000', currency: 'COP' },
    date: hoy(),
    idempotencyKey: 'e2e-movimientos-escritorio-cuenta-larga',
  });
  await api.exigir('POST', '/api/v1/movements', {
    date: hoy(),
    kind: 2,
    effect: 2,
    flow: 2,
    description: 'Prueba de tooltip de cuenta',
    amount: { amount: '1000', currency: 'COP' },
    links: { account: cuenta.account.id, category: semilla.catalogos.mercado },
    idempotencyKey: 'e2e-movimientos-escritorio-movimiento-largo',
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
    [2560, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await ir(page, 'movements');
    const vista = page.locator('app-movimientos-escritorio');
    const barra = vista.locator('[data-slot=barra-de-filtros]');
    const tabla = vista.locator('table');
    const filas = tabla.locator('tbody:not([data-slot=encabezado-de-grupo]) tr');
    await expect(filas.first()).toBeVisible();
    await expect(barra).toBeVisible();
    await expect.poll(() => barra.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    if (width === 1280) {
      await elegir(barra, 'Cuenta', nombreCuenta);
      const deLaCuenta = filas.filter({ hasText: nombreCuenta });
      await expect(filas.filter({ hasNotText: nombreCuenta })).toHaveCount(0);
      await expect(deLaCuenta.first()).toBeVisible();
      await deLaCuenta.first().locator('[data-slot=nombre-de-cuenta]').hover();
      await expect(page.getByRole('tooltip').filter({ hasText: nombreCuenta }).first()).toBeVisible();
      await elegir(barra, 'Cuenta', 'Todas las cuentas');
      await expect(filas.filter({ hasNotText: nombreCuenta }).first()).toBeVisible();
    }
    await desplegarCompromisos(page);
    const compromisos = page.locator('[data-slot=movimientos-compromisos]');
    await expect(compromisos.getByText('Compromiso ficticio de Escritorio 6').first()).toBeAttached();
    if (width < 2560) {
      const carruselCompromisos = compromisos.locator('[data-slot=compromisos-carrusel]');
      const pistaCompromisos = carruselCompromisos.locator('[data-slot=carrusel-pista]');
      const avance = carruselCompromisos.locator('[data-slot=carrusel-punto]').nth(1);
      await expect(
        compromisos.locator('[data-slot=compromisos-siguiente], [data-slot=compromisos-anterior]'),
      ).toHaveCount(0);
      await expect(avance).toBeEnabled();
      const controlesCompromisos = carruselCompromisos.locator('[data-slot=carrusel-controles]');
      expect(
        Math.abs(
          (await controlesCompromisos.boundingBox())!.y -
            (await pistaCompromisos.boundingBox())!.y -
            (await pistaCompromisos.boundingBox())!.height,
        ),
      ).toBeLessThanOrEqual(1);
      await avance.click();
      await expect(avance).toHaveAttribute('aria-current', 'true');
      await expect.poll(() => pistaCompromisos.evaluate((el) => el.scrollLeft)).toBeGreaterThan(10);
    }
    const indicadores = vista.locator('[data-slot=indicadores-escritorio]');
    await vista.getByRole('button', { name: 'Ver todos los indicadores' }).click();
    await expect(indicadores.locator('fin-indicador')).toHaveCount(7);
    if (width === 1280) {
      await indicadores.locator('[data-slot=carrusel-punto]').nth(1).click();
      await expect
        .poll(() => indicadores.locator('[data-slot=carrusel-pista]').evaluate((el) => el.scrollLeft))
        .toBeGreaterThan(10);
    }
    await vista.getByRole('button', { name: 'Ocultar indicadores' }).click();
    await expect(indicadores).toHaveCount(0);
    const antes = (await tabla.boundingBox())!;
    await tabla.locator('tbody:not([data-slot=encabezado-de-grupo]) tr').first().click();
    const detalle = detalleAcoplado(page);
    await expect(detalle).toBeVisible();
    await expect(tabla).toBeVisible();
    expect(Math.abs((await tabla.boundingBox())!.width - antes.width)).toBeLessThanOrEqual(1);
    await detalle.getByRole('button', { name: 'Cerrar panel', exact: true }).click();
    const botonPeriodo = vista.locator('[data-slot=movimientos-periodo-resumen] [data-slot=selector-periodo-chip]');
    await botonPeriodo.click();
    const periodo = page.locator('[data-slot=selector-periodo-panel]');
    await periodo.getByRole('tab', { name: 'Semana', exact: true }).click();
    const semanas = periodo.locator('[data-slot=selector-periodo-semanas]');
    await expect(semanas.getByRole('button').first()).toBeVisible();
    await expect(periodo.locator('fin-select')).toHaveCount(2);
    await semanas.getByRole('button').last().click();
    await expect(botonPeriodo).toContainText(/Semana/);
    await periodo.getByRole('button', { name: 'Listo', exact: true }).click();
  }
});
