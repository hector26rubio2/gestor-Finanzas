import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Download, type Route } from '@playwright/test';
import { iniciarApiComo, paginaComo } from '../support/roles';
import { apiUrl, webUrl } from '../support/entorno';
import { parseCsv } from '../../src/app/core/utils/csv';
// Ejecutar solo con E2E_DB_NAME=finanzas_e2e_concil_<número> en un carril local exclusivo.
// Las referencias se adjuntan como lote JSON separado, sin modificar el CSV de conciliación.
const doc = {
  schemaVersion: 1,
  baseCurrency: 'COP',
  accounts: [
    { ref: 'rio', name: 'Banco Rio', kind: 'Savings', currency: 'COP', isDefault: true },
    { ref: 'lago', name: 'Banco Lago', kind: 'Checking', currency: 'COP' },
  ],
  cards: [
    {
      ref: 'sol',
      name: 'Visa Sol',
      currency: 'COP',
      creditLimit: '5000000',
      statementDay: 25,
      paymentDueDay: 10,
      purchaseApr: '0',
    },
  ],
  categories: [
    { ref: 'comida', name: 'Alimentos Rio', type: 'Expense' },
    { ref: 'hogar', name: 'Hogar Rio', type: 'Expense' },
    { ref: 'sueldo', name: 'Nomina Rio', type: 'Income' },
  ],
};

test('Carga histórica y CSV de Movimientos por fecha, cuenta y categoría', async ({ browser }) => {
  test.setTimeout(180000);
  const db = process.env.E2E_DB_NAME ?? '';
  test.skip(!/^finanzas_e2e_concil_\d+$/.test(db), 'Requiere base exclusiva de conciliación');
  for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
  const api = await iniciarApiComo('superadmin');
  const sesion = await api.exigir('GET', '/api/v1/session');
  const org = sesion.organization.id;
  expect(org).toMatch(/^[0-9a-f-]{36}$/i);
  const sql = (consulta: string) =>
    execFileSync(
      'docker',
      ['exec', 'finanzas-postgres', 'psql', '-U', 'finanzas', '-d', db, '-At', '-v', 'ON_ERROR_STOP=1', '-c', consulta],
      { encoding: 'utf8' },
    ).trim();
  const cantidad = () => Number(sql(`select count(*) from finanzas.movements where organization_id='${org}'`));
  expect(cantidad()).toBe(0);
  sql(
    `insert into finanzas.feature_flag_overrides ("Id","Key","IsEnabled","OrganizationId","UpdatedAt") values(gen_random_uuid(),'import',true,'${org}',now())`,
  );

  const { page, cerrar } = await paginaComo(browser, 'superadmin');
  page.setDefaultTimeout(7000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  // El servicio limita conjuntamente esquema, previsualización y confirmación. Respetar Retry-After.
  let reintentarDesde = 0;
  const boton = (name: string) => page.getByRole('button', { name, exact: true });
  const archivo = page.locator('[data-tour=carga-datos] input[type=file]');
  const confirmar = boton('Confirmar importación');
  const resumen = page.locator('[data-tour=carga-fin]');
  const detalle = page.getByRole('region', { name: 'Detalle financiero' });
  const estado = () =>
    ['accounts', 'categories', 'cards', 'movements'].map((tabla) =>
      sql(
        `select count(*),md5(string_agg(row_to_json(t)::text,',' order by t."Id")) from finanzas.${tabla} t where organization_id='${org}'`,
      ),
    );
  async function subir(datos: typeof doc, csv?: string) {
    if (!page.url().endsWith('/import')) await page.goto('/import');
    if (await boton('Vaciar').count()) await boton('Vaciar').click();
    await boton('Subir archivo').click();
    if (reintentarDesde > Date.now()) {
      await new Promise((resolve) => setTimeout(resolve, reintentarDesde - Date.now()));
      await boton('Consultar formato').click();
    }
    await page.locator('[data-tour=carga-datos] select').first().selectOption('movements');
    await archivo.setInputFiles({
      name: 'referencias.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(datos)),
    });
    await expect(resumen).toContainText('1 lotes');
    await archivo.setInputFiles(
      csv
        ? { name: 'movimientos.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) }
        : join(__dirname, '../datos/conciliacion.csv'),
    );
    await expect(resumen).toContainText('2 lotes');
    for (let intento = 0; intento < 2; intento++) {
      const respuesta = page.waitForResponse(
        (r) => r.url().includes('/me/import/preview') && r.request().method() === 'POST',
      );
      await boton('Previsualizar').click();
      const r = await respuesta;
      if (r.status() !== 429) {
        expect(r.ok()).toBeTruthy();
        break;
      }
      const segundos = Number(r.headers()['retry-after'] ?? 60);
      console.log('Esperando Retry-After (segundos)', segundos);
      await new Promise((resolve) => setTimeout(resolve, 1000 * (segundos + 1)));
    }
    await expect(page.getByText(/Previsualización · Aún/)).toBeVisible();
    await boton('Tabla').click();
    console.log('Vista previa', await page.locator('section.full').innerText());
  }
  async function aplicar() {
    await confirmar.click();
    const respuesta = page.waitForResponse((r) => r.url().includes('/me/import?') && r.request().method() === 'POST');
    await boton('Importar').click();
    expect((await respuesta).ok()).toBeTruthy();
    await expect(confirmar).toHaveCount(0);
    await expect(resumen.locator('strong[role=status]')).toContainText('Carga completada');
    await page.waitForLoadState('networkidle');
    console.log('Comprobante', await resumen.locator('strong[role=status]').innerText());
  }
  async function seleccionar(nombre: string) {
    await page
      .getByRole('region', { name: 'Registros del lote' })
      .getByRole('button', { name: new RegExp(nombre) })
      .click();
    await expect(detalle.locator('caption')).toContainText(nombre);
  }
  try {
    const errores: string[] = [];
    page.on('pageerror', (e) => errores.push(e.message));
    page.on('response', (r) => {
      if (r.url().endsWith('/me/import/schema') && r.status() === 429)
        reintentarDesde = Date.now() + 1000 * (Number(r.headers()['retry-after'] ?? 60) + 1);
    });
    const vacio = estado();
    const cab = 'ref;date;kind;effect;flow;amount;currency;description;accountRef;categoryRef;rate';
    await test.step('Conciliación', async () => {
      await subir(doc);

      const [, ...base] = parseCsv(readFileSync(join(__dirname, '../datos/conciliacion.csv'), 'utf8'));
      for (const [ref, nombre] of [
        ['rio', 'Banco Rio'],
        ['lago', 'Banco Lago'],
        ['sol', 'Visa Sol'],
      ]) {
        await seleccionar(nombre);
        const esperado = base
          .filter((f) => f[8] === ref || f[10] === ref)
          .map((f) => [f[1], f[2], f[7], f[5] + ' ' + f[6]]);
        const visibles = await detalle
          .locator('tbody tr')
          .evaluateAll((rr) => rr.map((r) => Array.from(r.querySelectorAll('td'), (c) => c.innerText)));
        expect(visibles.map((f) => [f[0], f[1], f[3], f[4].split(' ').slice(-2).join(' ')])).toEqual(esperado);
      }
      await confirmar.click();
      await boton('Cancelar').click();
      await expect(boton('Importar')).toHaveCount(0);
      expect(estado()).toEqual(vacio);
      await aplicar();
      expect(cantidad()).toBe(12);
      const original = estado();
      await subir(doc);
      await expect(page.getByText(/Esta carga ya se aplicó/)).toBeVisible();
      await aplicar();
      await expect(resumen.locator('strong[role=status]')).toContainText('0 creados');
      expect(estado()).toEqual(original);
    });
    await test.step('Archivo con una fila válida y otra inválida: rechazo atómico', async () => {
      const original = estado();
      const invalido = [
        cab,
        'ok;2026-11-21;Expense;Expense;Outflow;5500;COP;Valido;rio;hogar;',
        'mal;2026-11-22;Expense;Expense;Outflow;-25;COP;Invalido;rio;hogar;',
      ].join('\n');
      await subir(doc, invalido);
      await expect(confirmar).toBeDisabled();
      await expect(page.locator('section.full [role=alert]').first()).toContainText('movements[1].amount');
      expect(estado()).toEqual(original);
    });
    await test.step('Carga con COP y USD a una tasa de 4.000', async () => {
      const lote = {
        ...doc,
        accounts: [...doc.accounts, { ref: 'usd', name: 'Cuenta USD', kind: 'Wallet', currency: 'USD' }],
        categories: [...doc.categories, { ref: 'serie', name: 'Serie CSV', type: 'Expense' }],
      };
      const serie = Array.from(
        { length: 105 },
        (_, j) => `s${j + 1};2026-11-15;Expense;Expense;Outflow;${1001 + j};COP;Serie ${j + 1};rio;serie;`,
      );
      const extra = [
        cab,
        ...serie,
        'fuera;2026-10-31;Expense;Expense;Outflow;111;COP;Otro mes;rio;serie;',
        'otra;2026-11-15;Expense;Expense;Outflow;222;COP;Otro banco;lago;serie;',
        'dolares;2026-11-15;Expense;Expense;Outflow;12.50;USD;Cambio USD;usd;serie;4000',
      ].join('\n');
      await subir(lote, extra);
      await seleccionar('Cuenta USD');
      await expect(detalle.locator('td.importe')).toHaveText('sale 12.5 USD');
      await seleccionar('Banco Lago');
      await expect(detalle.locator('td.importe')).toHaveText('sale 222 COP');
      await aplicar();
      expect(cantidad()).toBe(120);
      const valorUsd = sql(
        `select "OriginalCurrency","OriginalAmount"::float8,"ExchangeRate"::float8,"BaseAmount"::float8 from finanzas.movements where organization_id='${org}' and "Description"='Cambio USD'`,
      );
      expect(valorUsd).toBe('USD|12.5|4000|50000');
    });
    await page.clock.setFixedTime(new Date('2026-11-30T17:00:00Z'));
    await page.goto('/movements');
    await page.waitForLoadState('networkidle');
    for (const nombre of ['Este mes', 'Banco Rio', 'Serie CSV']) {
      const opcion = page.getByRole('radio', { name: nombre, exact: true });
      const cargado = page.waitForResponse(
        (r) => r.url() === apiUrl + '/api/v1/movements/search' && r.request().method() === 'POST' && r.ok(),
      );
      await opcion.click();
      await (await cargado).finished();
      await expect(page.locator('fin-table-zone[aria-busy=true]')).toHaveCount(0);
      await expect(opcion).toHaveAttribute('aria-checked', 'true');
      await page.waitForLoadState('networkidle');
    }
    const exportar = boton('Exportar CSV');
    const descargar = async () => {
      const promesa = page.waitForEvent('download');
      await exportar.click();
      const d = await promesa;
      expect(d.suggestedFilename()).toMatch(/^finanzas-movimientos-/);
      const [titulos, ...filas] = parseCsv(readFileSync(await d.path(), 'utf8'));
      console.log('Filas exportadas', filas.length);
      return filas.map((f) => Object.fromEntries(titulos.map((k, i) => [k, f[i]])));
    };
    // 105 importes de 1.001 a 1.105 COP. Suma de la progresión: 105 × 1.053 = 110.565.
    const busqueda = apiUrl + '/api/v1/movements/search';
    let paginas = 0;
    page.on('response', (r) => {
      if (r.url() === busqueda && r.request().method() === 'POST' && r.ok()) paginas++;
    });
    const importe = (fila: Record<string, string>) => {
      expect(fila['Importe']).toMatch(/^-COP\s[\d.]+$/);
      return -Number(fila['Importe'].replace(/\D/g, ''));
    };
    await test.step('Exportación filtrada de dos páginas', async () => {
      paginas = 0;
      const filas = await descargar();
      expect(paginas).toBe(2);
      expect(filas).toHaveLength(105);
      const porNombre = new Map(filas.map((f) => [f['Descripción'], f]));
      for (let i = 1; i <= 105; i++) {
        const f = porNombre.get('Serie ' + i)!;
        expect(f).toMatchObject({
          Fecha: '15/11/2026',
          Categoría: 'Serie CSV',
          'Cuenta o tarjeta': 'Banco Rio · Ahorros',
          'Moneda / tasa': 'COP',
          'Entrada / salida': 'Salida',
        });
        expect(importe(f)).toBe(-(1000 + i));
      }
      expect(filas.reduce((s, f) => s + importe(f), 0)).toBe(-110565);
    });
    for (const interrumpir of [1, 2]) {
      await test.step('Fallo de red en página ' + interrumpir, async () => {
        let peticiones = 0;
        const descargas: string[] = [];
        const vigilar = (d: Download) => descargas.push(d.suggestedFilename());
        const cortar = async (r: Route) => {
          if (r.request().method() === 'POST' && ++peticiones >= interrumpir) await r.abort('connectionfailed');
          else await r.continue();
        };
        const aviso = page.getByText(/No se descargó el CSV/).first();
        await expect(aviso).not.toBeVisible();
        page.on('download', vigilar);
        await page.route(busqueda, cortar);
        try {
          paginas = 0;
          await exportar.click();
          // El temporizador del aviso se pausa al perder el foco o al pasar el puntero por encima.
          await page.bringToFront();
          await page.mouse.move(1, 1);
          await expect(aviso).toBeVisible();
          await expect(aviso).not.toBeVisible({ timeout: 15000 });
          expect(peticiones).toBeGreaterThanOrEqual(interrumpir);
          expect(paginas).toBe(interrumpir - 1);
          expect(descargas).toEqual([]);
          console.log('Página interrumpida', interrumpir, 'descargas', descargas.length);
        } finally {
          await page.unroute(busqueda, cortar);
          page.off('download', vigilar);
        }
      });
    }
    await test.step('Exportación en dos monedas después de recuperar la conexión', async () => {
      const todas = page.waitForResponse((r) => r.url() === busqueda && r.request().method() === 'POST' && r.ok());
      await page.getByRole('radio', { name: 'Todas las cuentas', exact: true }).click();
      await (await todas).finished();
      await page.waitForLoadState('networkidle');
      const mixtas = await descargar();
      expect(mixtas).toHaveLength(107);
      const cop = mixtas.filter((f) => f['Moneda / tasa'] === 'COP');
      const usd = mixtas.filter((f) => f['Descripción'] === 'Cambio USD');

      expect(cop).toHaveLength(106);
      expect(usd).toHaveLength(1);
      expect(usd[0]['Moneda / tasa']).toMatch(/^USD 12,5 · TRM 4\.?000$/);
      expect(importe(usd[0])).toBe(-50000);
      // 110.565 + 222 COP. Los 12,50 USD se convierten a COP sólo para el total base.
      expect(cop.reduce((s, f) => s + importe(f), 0)).toBe(-110787);
      expect(mixtas.reduce((s, f) => s + importe(f), 0)).toBe(-160787);
    });
    // Las dos respuestas son válidas, pero una reclasificación entre páginas
    // quita un gasto de la segunda página. El total inicial deja de cuadrar.
    await test.step('Resultado incompleto con dos respuestas HTTP correctas', async () => {
      const tabla = `from finanzas.movements where organization_id='${org}'`;
      const [id, nombre] = sql(
        `select "Id","Description" ${tabla} and "Description" like 'Serie %' order by created_at,"Id" limit 1`,
      ).split('|');
      const categoria = sql(`select "CategoryId" ${tabla} and "Description"='Agua noviembre'`);
      let n = 0;
      const cambiar = async (r: Route) => {
        if (r.request().method() === 'POST' && ++n === 2) {
          await api.exigir('PUT', '/api/v1/movements/' + id + '/classification', {
            category: categoria,
            description: nombre,
          });
        }
        await r.continue();
      };
      const ficheros: string[] = [];
      page.on('download', (d) => ficheros.push(d.suggestedFilename()));
      await page.route(busqueda, cambiar);
      paginas = 0;
      await exportar.click();
      await expect(page.getByText(/No se descargó el CSV/).first()).toBeVisible();
      expect(paginas).toBeGreaterThanOrEqual(2);
      expect(sql(`select "CategoryId" ${tabla} and "Id"='${id}'`)).toBe(categoria);
      expect(ficheros).toEqual([]);
      console.log('Resultado incompleto', n, 'peticiones, descargas', ficheros.length);
    });
    await test.step('IMP-01 busca una cuenta por nombre y conserva el vínculo al desplazarse', async () => {
      await page.goto('/import');
      await boton('Crear manualmente').click();
      await page.getByLabel('Tipo de registro').selectOption('movements');
      const campo = page.locator('#ref-accountRef');
      await campo.fill('Banco Rio');
      await expect(page.getByRole('option').filter({ hasText: 'Banco Rio' })).toBeVisible();
      await campo.press('ArrowDown');
      await campo.press('Enter');
      await expect(campo).toHaveValue(/Banco Rio/);
      await page.mouse.wheel(0, 400);
      await expect(campo).not.toHaveValue(/vinculo:/);
      await expect(campo).toHaveValue(/Banco Rio/);
    });
    expect(errores).toEqual([]);
  } finally {
    await cerrar();
  }
});
