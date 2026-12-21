import { numeroDe } from '../support/tablero';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { iniciarApiComo, paginaComo } from '../support/roles';
import { apiUrl, webUrl } from '../support/entorno';
import { parseCsv } from '../../src/app/core/utils/csv';

// COP. Octubre: Río 1M + 2M - 200k - 100k - 500k. Lago recibe 500k.
// Noviembre: Río 2,2M + 1,8M - 100k - 50k. Lago paga 150k.
// La nevera (400k) se gasta en octubre. El abono amortiza 1 de 4 cuotas.
// Ajuste de octubre: 25k adicionales de agua. Sólo arrastra saldo a noviembre.
const esperado = [
  { mes: 'oct', rio: 2200000, lago: 500000, deuda: 400000, ingreso: 2000000, gasto: 700000, neto: 1300000 },
  { mes: 'nov', rio: 3850000, lago: 350000, deuda: 300000, ingreso: 1800000, gasto: 200000, neto: 1600000 },
  { mes: 'oct', rio: 2175000, lago: 500000, deuda: 400000, ingreso: 2000000, gasto: 725000, neto: 1275000 },
  { mes: 'nov', rio: 3825000, lago: 350000, deuda: 300000, ingreso: 1800000, gasto: 200000, neto: 1600000 },
];

const categorias = [
  [200000, 500000],
  [150000, 50000],
  [200000, 525000],
  [150000, 50000],
];

test('conciliación de octubre y noviembre', async ({ browser }) => {
  test.setTimeout(120000);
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
  const [cab, ...filas] = parseCsv(readFileSync(join(__dirname, '../datos/conciliacion.csv'), 'utf8'));
  expect(filas).toHaveLength(12);
  for (const fila of filas) expect(fila).toHaveLength(cab.length);
  const movimientos = filas.map((f) =>
    Object.fromEntries(f.flatMap((v, i) => (v ? [[cab[i], cab[i] === 'installments' ? Number(v) : v]] : []))),
  );
  const cargar = async (n: number) => {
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
      movements: movimientos.slice(0, n),
    };
    const ruta = '/api/v1/me/import';
    const plan = await api.exigir('POST', ruta + '/preview?modalidad=archivo', doc);

    expect(plan.errores).toEqual([]);
    const recibo = await api.exigir('POST', ruta + '?modalidad=archivo', doc);
    console.log('Importación', recibo.creados, recibo.omitidos, cantidad());
    expect.soft(cantidad()).toBe(n);
    return recibo;
  };
  await cargar(7);
  const { page, cerrar } = await paginaComo(browser, 'superadmin');
  await page.setViewportSize({ width: 1440, height: 1000 });

  page.setDefaultTimeout(6000);
  const libro = `from finanzas.movements where organization_id='${org}'`;
  const comprobar = (fuente: string, actual: unknown, objetivo: unknown) => {
    console.log(fuente, JSON.stringify(actual));
    expect.soft(actual, fuente).toEqual(objetivo);
  };
  const cargarPagina = async (ruta: string) => {
    await page.goto('/' + ruta, { waitUntil: 'domcontentloaded' });
    await page.locator('main').first().waitFor();
    await page.waitForLoadState('networkidle');
  };
  const cuentas = async (i: number) => {
    await cargarPagina('accounts');
    const saldo = async (nombre: string, esDeuda = false) => {
      await page.getByPlaceholder('Nombre o terminación').fill(nombre);
      await page.getByRole('option', { name: new RegExp(nombre) }).click();
      const cifra = page.getByRole('region', { name: nombre, exact: true }).locator('[data-slot=saldo-grande] strong');
      const valor = numeroDe(await cifra.innerText());
      return esDeuda ? -valor : valor;
    };
    const e = esperado[i];
    comprobar(
      'Cuentas ' + i,
      [await saldo('Banco Rio'), await saldo('Banco Lago'), await saldo('Visa Sol', true)],
      [e.rio, e.lago, -e.deuda],
    );
  };
  const planificar = async (fecha: string, n: number) => {
    await page.clock.setFixedTime(new Date(fecha + 'T17:00:00Z'));
    console.log('Planificación al', fecha);
    const antes = cantidad();
    await cargarPagina('planning');
    const deudas = page.locator('button[data-tour="planificacion-abrir-deudas"]');
    await expect(deudas).toBeVisible();
    if ((await deudas.getAttribute('aria-expanded')) !== 'true') await deudas.click();
    const tarjetas = page.locator('fin-deudas-del-plan article').filter({
      has: page.getByRole('checkbox', { name: /^Visa Sol/ }),
    });
    await expect(tarjetas.first()).toBeVisible();
    const datos = await Promise.all(
      (await tarjetas.all()).map(async (fila) => [
        await fila.getByRole('checkbox').getAttribute('aria-label'),
        await fila.getByLabel('Saldo', { exact: true }).inputValue(),
        await fila.getByLabel('Cuotas', { exact: true }).inputValue(),
      ]),
    );
    console.log('Planificación', datos);
    const suma = datos.reduce((acc, d) => acc + numeroDe(d[1]!), 0);
    comprobar('Planificación saldo tarjeta', suma, n * 100000);
    comprobar(
      'Planificación sin comisiones ' + fecha,
      datos.filter((d) => d[0]?.includes('Comisiones')),
      [],
    );
    comprobar(
      'Cuotas de compra ' + fecha,
      datos.filter((d) => d[0]?.includes('Compras')).map((d) => [numeroDe(d[1]!), Number(d[2])]),
      [[n * 100000, n]],
    );
    comprobar('Sin movimientos nuevos', cantidad(), antes);
  };
  const revisar = async (i: number) => {
    const e = esperado[i];
    // Sólo se fija la fecha del navegador para abrir el mes en Inicio y Reportes.
    await page.clock.setFixedTime(new Date(e.mes === 'oct' ? '2026-10-31T17:00:00Z' : '2026-11-30T17:00:00Z'));
    const totales = [e.ingreso, e.gasto, e.neto];
    const porCuenta = sql(
      `select sum(case when "CashFlow"=1 then "OriginalAmount" else -"OriginalAmount" end) ${libro} and "AccountId" is not null and "Date" < '${e.mes === 'oct' ? '2026-11-01' : '2026-12-01'}' group by "AccountId" order by min("Date")`,
    )
      .split('\n')
      .map(Number);
    comprobar('PostgreSQL Río y Lago ' + i, porCuenta, [e.rio, e.lago]);
    const saldos = sql(
      `select sum(case when "CashFlow"=1 then "OriginalAmount" else -"OriginalAmount" end) filter(where "AccountId" is not null),sum(case when "CashFlow"=1 then -"OriginalAmount" else "OriginalAmount" end) filter(where "CardId" is not null) ${libro} and "Date" < '${e.mes === 'oct' ? '2026-11-01' : '2026-12-01'}'`,
    )
      .split('|')
      .map(Number);
    comprobar('PostgreSQL ' + i, saldos, [e.rio + e.lago, e.deuda]);
    await cargarPagina('dashboard');
    const inicio = (await page.locator('main').first().innerText()).split('\n').filter(Boolean);
    const kpi = (nombre: string) => {
      const ix = inicio.indexOf(nombre);
      return ix < 0 ? null : numeroDe(inicio[ix + 1]);
    };
    comprobar('Inicio ' + i, ['Ingresos', 'Gastos', 'Resultado neto'].map(kpi), totales);
    // Es el saldo actual, independiente del período de los KPI económicos.
    comprobar('Inicio disponible actual ' + i, kpi('Saldo actual'), i < 2 ? 4200000 : 4175000);
    await cargarPagina('reports');
    const texto = await page.locator('main').first().innerText();
    comprobar('Reporte neto ' + i, numeroDe(texto.match(/Flujo neto\s+([^\n]+)/)?.[1] ?? '0'), e.neto);
    const descarga = page.waitForEvent('download');
    await page.locator('[data-slot=exportar]').click();
    const csv = parseCsv(readFileSync(await (await descarga).path(), 'utf8'));
    comprobar(
      'CSV Alimentos y Hogar ' + i,
      ['Alimentos Rio', 'Hogar Rio'].map((c) => Number(csv.find((f) => f[0] === c)?.[1])),
      categorias[i],
    );
    const fila = csv.find((f) => f[0] === e.mes);
    comprobar('CSV ' + i, fila?.slice(1).map(Number), totales);
  };
  try {
    await cuentas(0);
    await planificar('2026-10-31', 4);
    await cargar(12);
    await cuentas(1);
    const huella = () =>
      sql(
        `select md5(string_agg(row_to_json(m)::text,',' order by m."Id")) from finanzas.movements m where organization_id='${org}'`,
      );
    const antes = huella();
    const repetida = await cargar(12);
    comprobar('Reimportación', [repetida.creados, repetida.omitidos, huella()], [0, 12, antes]);
    await cuentas(1);
    await planificar('2026-11-30', 3);
    await revisar(0);
    await revisar(1);
    const [account, category] = sql(`select "AccountId","CategoryId" ${libro} and "Description"='Agua octubre'`).split(
      '|',
    );
    await api.exigir('POST', '/api/v1/movements', {
      date: '2026-10-15',
      kind: 2,
      effect: 2,
      flow: 2,
      amount: { amount: '25000', currency: 'COP' },
      links: { account, category },
      description: 'Ajuste agua octubre',
      idempotencyKey: 'conciliacion-ajuste-octubre',
    });
    comprobar('Con ajuste', cantidad(), 13);
    await cuentas(3);
    await revisar(2);
    await revisar(3);
    // El vencimiento del 10 de diciembre no es un pago. No hay comisión ni un segundo abono.
    await planificar('2026-12-16', 3);
  } finally {
    await cerrar();
  }
});
