import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { apiUrl, webUrl } from '../support/entorno';
import { iniciarApiComo, paginaComo } from '../support/roles';

for (const [modo, width, height] of [
  ['Ultrawide', 2560, 1080],
  ['Escritorio', 1280, 720],
] as const) {
  test(`${modo}: formato por tipo, moneda, referencia y detalle sin guardar`, async ({ browser }) => {
    const db = process.env.E2E_DB_NAME ?? '';
    test.skip(!/^finanzas_e2e_concil_\d+$/.test(db), 'Requiere PostgreSQL descartable de conciliación');
    for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
    const api = await iniciarApiComo('superadmin');
    const session = await api.exigir('GET', '/api/v1/session');
    const org: string = session.organization.id;
    expect(org).toMatch(/^[0-9a-f-]{36}$/i);
    execFileSync('docker', [
      'exec',
      'finanzas-postgres',
      'psql',
      '-U',
      'finanzas',
      '-d',
      db,
      '-At',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      'insert into finanzas.feature_flag_overrides ("Id","Key","IsEnabled","OrganizationId","UpdatedAt") ' +
        "values(gen_random_uuid(),'import',true,'" +
        org +
        "',now()) on conflict do nothing",
    ]);
    const { page, cerrar } = await paginaComo(browser, 'superadmin');
    const boton = (nombre: string) => page.getByRole('button', { name: nombre, exact: true });
    const sufijo = Date.now().toString(36);
    const nombreUSD = 'Ahorros USD auditoría ' + sufijo;
    const refUSD = 'usd-' + sufijo;
    let vistas = 0;
    let confirmaciones = 0;
    page.on('request', (r) => {
      if (r.method() !== 'POST') return;
      const path = new URL(r.url()).pathname;
      if (path.endsWith('/me/import/preview')) vistas++;
      if (path.endsWith('/me/import')) confirmaciones++;
    });
    await page.route(/\/api\/v1\/me\/import(?:\?|$)/, (ruta) =>
      ruta.request().method() === 'POST' ? ruta.abort() : ruta.continue(),
    );
    try {
      await page.setViewportSize({ width, height });
      let consultasDeFormato = 0;
      await page.route('**/api/v1/me/import/schema', (ruta) =>
        ++consultasDeFormato === 1
          ? ruta.fulfill({ status: 503, contentType: 'application/json', body: '{}' })
          : ruta.continue(),
      );
      await page.goto('/import');
      const carga = page.locator('[data-page="import"][data-distribucion-amplia]');
      await expect(carga.locator('.detalle-previa-ultra')).toBeVisible();
      await expect.poll(() => carga.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      await expect(boton('Descargar plantilla de lote JSON')).toBeVisible();
      expect(consultasDeFormato).toBeGreaterThanOrEqual(2);
      await boton('Crear manualmente').click();
      await expect(page.locator('#carga-registro-manual')).toBeVisible();
      await boton('Pegar datos').click();
      await boton('Tabla CSV / Excel').click();
      const preparacion = page.locator('.contenido-preparacion');
      await preparacion.getByRole('combobox', { name: /^Tipo de tabla:/ }).click();
      await page.getByRole('option', { name: 'Personas', exact: true }).click();
      const datos = page.getByRole('textbox', { name: 'Datos para pegar' });
      await datos.fill('ref;name;kind;currency\nx;Cuenta mezclada;Savings;COP');
      await boton('Agregar datos').click();
      await expect(
        page
          .getByRole('alert')
          .filter({ hasText: /encabezados|tipo elegido/ })
          .first(),
      ).toBeVisible();
      expect(vistas).toBe(0);
      await boton('Lote JSON').click();
      await expect(preparacion.getByRole('combobox', { name: /^Tipo de tabla:/ })).toHaveCount(0);
      const lote = {
        schemaVersion: 1,
        baseCurrency: 'COP',
        accounts: [
          { ref: refUSD, name: nombreUSD, currency: 'USD', kind: 'Savings' },
          { ref: 'cop-' + sufijo, name: 'Ahorros COP auditoría ' + sufijo, currency: 'COP', kind: 'Savings' },
        ],
        people: [{ ref: 'persona-' + sufijo, name: 'Ana auditoría ' + sufijo, kind: 'Person' }],
        movements: [100, 101].flatMap((cantidad) =>
          Array.from({ length: cantidad }, (_, i) => ({
            ref: `limite-${cantidad}-${i}-${sufijo}`,
            date: '2026-09-05',
            kind: 'Expense',
            effect: 'Expense',
            flow: 'Outflow',
            amount: String(i + 1),
            currency: 'COP',
            accountRef: 'cop-' + sufijo,
            description: `Grupo límite ${cantidad} · ${i + 1}`,
          })),
        ),
      };
      await datos.fill(JSON.stringify(lote));
      await boton('Agregar datos').click();
      const resumen = page.locator('.resumen-carga');
      await expect(resumen.locator('.totales-previa strong').getByText(/^Nuevos\s*·\s*204$/)).toBeVisible();
      const mapa = page.locator('fin-mapa-de-carga');
      const nodo = mapa.getByRole('button', { name: nombreUSD });
      await expect(nodo).toBeVisible();
      const buscador = mapa.getByRole('combobox', { name: 'Buscar nodo en el mapa' });
      await buscador.fill('Ahorros USD');
      await expect(page.getByRole('option', { name: new RegExp(nombreUSD) })).toBeVisible();
      await buscador.press('ArrowDown');
      await buscador.press('Enter');
      await expect(nodo).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.detalle-previa-ultra').getByText(nombreUSD, { exact: true }).first()).toBeVisible();
      // Foblex centra el objetivo después de medir y renderizar los nodos y conexiones.
      await expect
        .poll(async () => {
          const [cajaNodo, lienzo] = await Promise.all([nodo.boundingBox(), mapa.locator('f-flow').boundingBox()]);
          if (!cajaNodo || !lienzo) return Infinity;
          return Math.max(
            Math.abs(cajaNodo.x + cajaNodo.width / 2 - lienzo.x - lienzo.width / 2),
            Math.abs(cajaNodo.y + cajaNodo.height / 2 - lienzo.y - lienzo.height / 2),
          );
        })
        .toBeLessThan(24);
      await boton('Tabla').click();
      const tabla = page.getByRole('region', { name: 'Registros y relaciones del lote' });
      await expect(tabla.locator('tbody tr')).toHaveCount(100);
      await resumen.getByText('Registros y filtros', { exact: true }).click();
      const buscar = resumen.getByRole('searchbox', { name: 'Buscar registros' });
      const paginacion = page.getByRole('navigation', { name: 'Páginas de la tabla' });
      await buscar.fill('Grupo límite 100');
      await expect(page.getByText('100 registros', { exact: true })).toBeVisible();
      await expect(paginacion).toHaveCount(0);
      await buscar.fill('Grupo límite 101');
      await expect(page.getByText('101 registros', { exact: true })).toBeVisible();
      await expect(paginacion.getByText('Página 1 de 2', { exact: true })).toBeVisible();
      await paginacion.getByRole('button', { name: 'Página siguiente de la tabla' }).press('Enter');
      await expect(paginacion.getByText('Página 2 de 2', { exact: true })).toBeVisible();
      await expect(tabla.locator('tbody tr')).toHaveCount(1);
      await expect(paginacion.getByRole('button', { name: 'Página siguiente de la tabla' })).toBeDisabled();
      await paginacion.getByRole('button', { name: 'Página anterior de la tabla' }).press('Space');
      await expect(paginacion.getByText('Página 1 de 2', { exact: true })).toBeVisible();
      await buscar.fill('No coincide con ninguna fila');
      await expect(tabla.getByText('No hay registros con estos filtros.')).toBeVisible();
      await boton('Mapa').click();
      await expect(mapa.getByText('No hay nodos para los filtros actuales.')).toBeVisible();
      await boton('Gráfica').click();
      await boton('Saldos').click();
      await expect(page.getByText('No hay cuentas ni tarjetas con estos filtros.')).toBeVisible();
      await buscar.fill('');
      await boton('Tabla').click();
      await resumen.getByRole('combobox', { name: /^Moneda:/ }).click();
      await page.getByRole('option', { name: 'USD', exact: true }).click();
      await expect(tabla.locator('tbody tr')).toHaveCount(1);
      await expect(tabla.getByRole('button', { name: new RegExp(nombreUSD) })).toBeVisible();
      await boton('Gráfica').click();
      await expect(page.getByRole('heading', { name: 'Detalle de la previsualización' })).toBeVisible();
      await boton('Saldos').click();
      const grafica = page.getByRole('figure', { name: 'Comparación por moneda' });
      await expect(grafica.getByRole('button', { name: new RegExp(nombreUSD) })).toBeVisible();
      expect(confirmaciones).toBe(0);
    } finally {
      await cerrar();
    }
  });
}
