import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { apiUrl, webUrl } from '../support/entorno';
import { iniciarApiComo, paginaComo } from '../support/roles';

test('Privacidad descarga un historial reutilizable y distingue el archivo personal', async ({ browser }) => {
  const db = process.env.E2E_DB_NAME ?? '';
  test.skip(!/^finanzas_e2e_privacidad_[a-z0-9_]+$/.test(db), 'Requiere base exclusiva de privacidad');
  for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');

  const api = await iniciarApiComo('superadmin');
  const { organization } = await api.exigir('GET', '/api/v1/session');
  expect(organization.id).toMatch(/^[0-9a-f-]{36}$/i);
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
    `insert into finanzas.feature_flag_overrides ("Id","Key","IsEnabled","OrganizationId","UpdatedAt") values(gen_random_uuid(),'import',true,'${organization.id}',now())`,
  ]);

  const original = {
    schemaVersion: 1,
    baseCurrency: 'COP',
    accounts: [{ ref: 'cta', name: 'Cuenta Portabilidad E2E', kind: 'Savings', currency: 'COP' }],
    categories: [{ ref: 'cat', name: 'Categoría Portabilidad E2E', type: 'Expense' }],
    movements: [
      {
        ref: 'mov',
        date: '2026-11-15',
        kind: 'Expense',
        effect: 'Expense',
        flow: 'Outflow',
        amount: '23450',
        currency: 'COP',
        description: 'Gasto Portabilidad E2E',
        accountRef: 'cta',
        categoryRef: 'cat',
      },
    ],
  };
  await api.exigir('POST', '/api/v1/me/import?modalidad=archivo', original);

  const { page, cerrar } = await paginaComo(browser, 'superadmin');
  await page.setViewportSize({ width: 2560, height: 1080 });
  const boton = (name: string) => page.getByRole('button', { name, exact: true });
  const descargar = async (nombre: string) => {
    const [descarga] = await Promise.all([page.waitForEvent('download'), boton(nombre).click()]);
    const path = await descarga.path();
    expect(path).not.toBeNull();
    return { nombre: descarga.suggestedFilename(), bytes: readFileSync(path!) };
  };

  try {
    await page.goto('/settings?section=privacy');
    await expect(boton('Exportar mis datos personales')).toBeVisible();
    const personal = await descargar('Exportar mis datos personales');
    expect(JSON.parse(personal.bytes.toString()).format).toBe('finanzas-export');
    const historico = await descargar('Exportar para Carga histórica');
    expect(historico.nombre).toMatch(/^finanzas-carga-historica-v1-.*\.json$/);
    const documento = JSON.parse(historico.bytes.toString());
    expect(documento.schemaVersion).toBe(1);
    expect(documento.user).toBeUndefined();
    const cuenta = documento.accounts.find((a: { name: string }) => a.name === original.accounts[0].name);
    const categoria = documento.categories.find((a: { name: string }) => a.name === original.categories[0].name);
    const movimiento = documento.movements.find(
      (m: { description: string }) => m.description === original.movements[0].description,
    );
    expect(movimiento).toMatchObject({ currency: 'COP', accountRef: cuenta.ref, categoryRef: categoria.ref });
    expect(Number(movimiento.amount)).toBe(23450);

    await page.goto('/import');
    await boton('Subir archivo').click();
    const archivo = page.locator('[data-tour=carga-datos] input[type=file]');
    const subir = (f: typeof historico) =>
      archivo.setInputFiles({ name: f.nombre, mimeType: 'application/json', buffer: f.bytes });
    await subir(personal);
    await expect(page.getByText(/es una copia personal, no un lote importable/)).toBeVisible();
    const [plan] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/me/import/preview') && r.request().method() === 'POST'),
      subir(historico),
    ]);
    expect(plan.ok()).toBeTruthy();
    const resumen = page
      .getByRole('region', { name: 'Resumen de previsualización' })
      .or(page.locator('[data-tour=carga-fin]'));
    await expect(resumen).toContainText(/Errores · 0/);
    await expect(resumen).toContainText(/Duplicados · [1-9]/);
  } finally {
    await cerrar();
  }
});
