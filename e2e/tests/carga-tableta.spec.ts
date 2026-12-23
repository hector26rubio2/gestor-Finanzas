import { expect, test, type Page } from '@playwright/test';
import { apiUrl, webUrl } from '../support/entorno';
import { configurarLimitado, iniciarApiComo, paginaComo } from '../support/roles';

const aislado = /^finanzas_e2e_tableta_carga_[a-z0-9]+$/.test(process.env.E2E_DB_NAME ?? '');
const boton = (p: Page, nombre: string) => p.getByRole('button', { name: nombre, exact: true });
const esPost = (metodo: string, url: string, suffix: string) =>
  metodo === 'POST' && new URL(url).pathname === '/api/v1/me/import' + suffix;

async function habilitarCarga() {
  for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
  const api = await iniciarApiComo('superadmin');
  const sesion = await api.exigir<{ organization: { id: string } }>('GET', '/api/v1/session');
  await api.exigir('PUT', '/api/v1/superadmin/feature-flags/import', {
    organizationId: sesion.organization.id,
    userId: null,
    isEnabled: true,
  });
  return api;
}

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test(
    'Carga Tableta ' + width + 'x' + height + ': archivo, manual, pegado, permisos de flujo y persistencia',
    async ({ browser }) => {
      test.skip(!aislado, 'Requiere base PostgreSQL descartable de Tableta.');
      const api = await habilitarCarga();
      const { page, cerrar } = await paginaComo(browser, 'superadmin');
      test.setTimeout(150_000);
      const clave = 'tabletacarga' + width;
      const nombres = {
        manual: 'Persona manual ' + clave,
        pegar: 'Persona pegada ' + clave,
        cuenta: 'Cuenta nueva ' + clave,
      };
      const peticiones = { previas: 0, escrituras: 0 };
      page.on('request', (r) => {
        if (esPost(r.method(), r.url(), '/preview')) peticiones.previas++;
        if (esPost(r.method(), r.url(), '')) peticiones.escrituras++;
      });
      const previa = async (accion: () => Promise<unknown>) => {
        const [respuesta] = await Promise.all([
          page.waitForResponse((r) => esPost(r.request().method(), r.url(), '/preview'), { timeout: 15_000 }),
          accion(),
        ]);
        expect(respuesta.status()).toBe(200);
        await respuesta.finished();
      };
      const modo = (nombre: string) =>
        page.locator('[data-tour=carga-modo]').getByRole('button', { name: nombre, exact: true });
      const resumen = page.locator('.resumen-carga');
      const modal = page.getByRole('alertdialog', { name: 'Confirmar importación' });
      const selectorDeTipo = page.getByRole('combobox', { name: /^Tipo de tabla:/ });
      const personas = () => api.exigir<{ displayName: string }[]>('GET', '/api/v1/people');
      const cuentas = () => api.exigir<{ name: string }[]>('GET', '/api/v1/accounts');
      try {
        await page.setViewportSize({ width, height });
        const esEsquema = (url: string) => new URL(url).pathname === '/api/v1/me/import/schema';
        const [formato] = await Promise.all([page.waitForResponse((r) => esEsquema(r.url())), page.goto('/import')]);
        if (formato.status() === 429) {
          const espera = Number(formato.headers()['retry-after'] ?? 60);
          await new Promise((resolve) => setTimeout(resolve, (espera + 1) * 1_000));
          const [reintento] = await Promise.all([
            page.waitForResponse((r) => esEsquema(r.url())),
            boton(page, 'Reintentar formato').click(),
          ]);
          expect(reintento.ok()).toBe(true);
        } else {
          expect(formato.ok()).toBe(true);
        }
        const raiz = page.locator('fin-carga[data-dispositivo=tableta]');
        await expect(raiz).toBeVisible();

        await modo('Crear manualmente').click();
        const manual = page.locator('#carga-registro-manual');
        await expect(manual).toBeVisible();
        await manual.getByRole('textbox', { name: 'Referencia única' }).fill(clave + 'manual');
        await manual.getByRole('textbox', { name: 'Nombre', exact: true }).fill(nombres.manual);
        const clase = manual.getByRole('combobox', { name: /Tipo de persona|Tipo:/ });
        if ((await clase.count()) && (await boton(page, 'Agregar registro').isDisabled())) {
          await clase.click();
          await page.getByRole('option', { name: 'Persona', exact: true }).click();
        }
        await previa(() => boton(page, 'Agregar registro').click());

        await modo('Subir archivo').click();
        await boton(page, 'Lote JSON').click();
        const lote = {
          schemaVersion: 1,
          people: Array.from({ length: 102 }, (_, i) => ({
            ref: clave + 'archivo' + i,
            name: 'Persona archivo ' + clave + ' ' + i,
            kind: 'Person',
          })),
          accounts: [{ ref: clave + 'cuenta', name: nombres.cuenta, kind: 'Cash', currency: 'COP' }],
        };
        await previa(() =>
          raiz.locator('input[type=file]').setInputFiles({
            name: 'tableta.json',
            mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify(lote)),
          }),
        );
        await modo('Pegar datos').click();
        await boton(page, 'Tabla CSV / Excel').click();
        await selectorDeTipo.click();
        await page.getByRole('option', { name: 'Personas', exact: true }).click();
        const texto = page.getByRole('textbox', { name: 'Datos para pegar' });
        const previasAntes = peticiones.previas;
        await texto.fill('ref;name;kind;currency\\ncuenta;No importar;Savings;COP'.replace('\\n', '\n'));
        await boton(page, 'Agregar datos').click();
        await expect(
          page
            .getByRole('alert')
            .filter({ hasText: /encabezados|tipo elegido/ })
            .first(),
        ).toBeVisible();
        expect(peticiones.previas).toBe(previasAntes);
        expect(peticiones.escrituras).toBe(0);

        await texto.fill('ref\tname\n' + clave + 'pegada\t' + nombres.pegar);
        await previa(() => boton(page, 'Agregar datos').click());
        await boton(page, 'Tabla').click();
        const tabla = raiz.getByRole('region', { name: 'Registros y relaciones del lote', exact: true });
        const filas = tabla.locator('tbody tr');
        await expect(filas).toHaveCount(100);
        const paginas = raiz.getByRole('navigation', { name: 'Páginas de la tabla' });
        await expect(paginas).toContainText('1 de 2');
        await paginas.getByRole('button', { name: /Página siguiente de la tabla/ }).click();
        await expect(filas).toHaveCount(5);
        if (width > height) await boton(page, 'Resumen').click();
        await resumen.getByText('Registros y filtros', { exact: true }).click();
        const filtro = raiz.getByRole('combobox', { name: /^Filtrar por tipo:/ });
        await filtro.press('Enter');
        await page.getByRole('option', { name: 'Cuentas', exact: true }).click();
        await expect(filas).toHaveCount(1);
        await expect(filas.first()).toContainText(nombres.cuenta);
        if (width > height) {
          await filtro.press('Escape');
          await expect(boton(page, 'Resumen')).toBeFocused();
        } else {
          const plegar = boton(page, 'Ocultar vista previa');
          await plegar.focus();
          await plegar.press('Enter');
          await expect(tabla).toBeHidden();
          const abrir = boton(page, 'Mostrar vista previa');
          await expect(abrir).toBeFocused();
          await abrir.press('Enter');
          await expect(filas).toHaveCount(1);
        }
        const confirmar = boton(page, 'Confirmar importación');
        await confirmar.click();
        await expect(modal).toBeVisible();
        await modal.getByRole('button', { name: 'Cancelar', exact: true }).click();
        await expect(modal).toBeHidden();
        expect(peticiones.escrituras).toBe(0);
        expect((await personas()).some((f) => f.displayName.includes(clave))).toBe(false);
        expect((await cuentas()).some((f) => f.name === nombres.cuenta)).toBe(false);

        await confirmar.click();
        const [respuesta] = await Promise.all([
          page.waitForResponse((r) => esPost(r.request().method(), r.url(), '')),
          modal.getByRole('button', { name: 'Importar', exact: true }).click(),
        ]);
        expect(respuesta.status()).toBe(200);
        await expect(page.getByRole('status').filter({ hasText: /Carga completada/ })).toBeVisible();
        expect(peticiones.escrituras).toBe(1);
        const guardadas = (await personas()).filter((f) => f.displayName.includes(clave)).map((f) => f.displayName);
        expect(guardadas).toHaveLength(104);
        expect(guardadas).toEqual(
          expect.arrayContaining([nombres.manual, nombres.pegar, 'Persona archivo ' + clave + ' 101']),
        );
        expect((await cuentas()).filter((f) => f.name === nombres.cuenta)).toHaveLength(1);
      } finally {
        await cerrar();
      }
    },
  );
}

test('Carga Tableta: rol de lectura no recibe acciones de importación en ninguna orientación', async ({ browser }) => {
  test.skip(!aislado, 'Requiere base PostgreSQL descartable de Tableta.');
  const api = await habilitarCarga();
  await configurarLimitado(api, ['importacion.ver', 'importacion.previsualizacion.ver']);
  const { page, cerrar } = await paginaComo(browser, 'limitado');
  const escrituras: string[] = [];
  page.on('request', (r) => {
    if (esPost(r.method(), r.url(), '') || esPost(r.method(), r.url(), '/preview')) escrituras.push(r.url());
  });
  try {
    for (const [width, height] of [
      [768, 1024],
      [1024, 768],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto('/import');
      await expect(page.getByText('Solicita acceso a una modalidad de carga.')).toBeVisible();
      for (const nombre of ['Subir archivo', 'Crear manualmente', 'Pegar datos', 'Confirmar importación']) {
        await expect(boton(page, nombre)).toHaveCount(0);
      }
    }
    expect(escrituras).toEqual([]);
  } finally {
    await cerrar();
  }
});
