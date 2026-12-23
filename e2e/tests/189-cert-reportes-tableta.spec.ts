import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';
import { apiUrl, webUrl } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { configurarLimitado, iniciarApiComo } from '../support/roles';
import { ir } from '../support/ui';

const segura = () =>
  /^finanzas_e2e_cert_reportes_\d+$/.test(process.env.E2E_DB_NAME ?? '') &&
  [apiUrl, webUrl].every((url) => new URL(url).hostname === 'localhost');
const axeJs = createRequire(resolve('package.json')).resolve('axe-core/axe.min.js');
const tamaños = [
  [768, 1024, 'vertical'],
  [1024, 768, 'horizontal'],
] as const;
const movimiento = (date: string, amount: number, account: string, category: string, description: string) => ({
  date,
  kind: 2,
  effect: 2,
  flow: 2,
  amount: { amount: String(amount), currency: 'COP' },
  links: { account, category },
  description,
  idempotencyKey: `cert-reportes-${description}`,
});
const mes = (atras: number) => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - atras, 10)).toISOString().slice(0, 7);
};

async function entrar(page: Page, ruta = 'reports') {
  await ir(page, ruta);
  const pantalla = page.getByRole('dialog', { name: 'Bienvenido a Finanzas' });
  if (await pantalla.isVisible()) await pantalla.getByRole('button', { name: 'Entendido' }).click();
  const tableta = page.locator('app-reports-tableta');
  await expect(tableta).toBeVisible();
  return tableta;
}

for (const [width, height, orientacion] of tamaños) {
  test.describe('Certificación Reportes Tableta ' + orientacion, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
    test.beforeEach(() => test.skip(!segura(), 'Solo API local con PostgreSQL descartable'));

    test('reconcilia trazabilidad, filtros y archivos con los movimientos de PostgreSQL', async ({
      page,
      apiComo,
      semilla,
    }) => {
      const api = await apiComo('superadmin');
      const actual = mes(1),
        anterior = mes(2);
      const apellido = 'CERT-RPT ' + orientacion;
      const categoria = await api.exigir('POST', '/api/v1/categories', {
        name: apellido,
        type: 2,
        color: '#7c3aed',
        icon: 'cart',
      });
      const registrar = (date: string, amount: number, name: string) =>
        api.exigir('POST', '/api/v1/movements', movimiento(date, amount, semilla.cuentas.ahorros, categoria.id, name));
      const fuerte = orientacion === 'vertical' ? 92301 : 192301;
      const a = await registrar(actual + '-10', fuerte, apellido + ' actual A');
      const b = await api.exigir('POST', '/api/v1/movements', {
        ...movimiento(actual + '-11', 300, semilla.cuentas.ahorros, categoria.id, apellido + ' actual B'),
        amount: { amount: '300', currency: 'USD' },
        rate: '4000',
        rateAsOf: actual + '-11',
      });
      const c = await registrar(anterior + '-10', 10777, apellido + ' anterior C');
      const app = await entrar(page, 'reports?meses=1&mes=' + actual);
      const hallazgo = app.locator('[data-slot=hallazgos-accionables]');
      await expect(hallazgo).toContainText(apellido);
      await hallazgo.getByRole('button', { name: 'Ver movimientos' }).click();
      const detalle = app.locator('fin-trazabilidad-de-resumen');
      await expect(detalle).toBeVisible();
      const rows = detalle.locator('tbody tr');
      await expect(rows.filter({ hasText: apellido + ' actual A' })).toHaveCount(1);
      await expect(rows.filter({ hasText: apellido + ' actual B' })).toHaveCount(1);
      await expect(rows.filter({ hasText: apellido + ' anterior C' })).toHaveCount(0);
      const status = detalle.getByRole('status').first();
      await expect(status).toContainText(orientacion === 'vertical' ? /1\D292\D301/ : /1\D392\D301/);
      const fila = rows.filter({ hasText: apellido + ' actual A' }).getByRole('button');
      await fila.focus();
      await fila.press('Enter');
      await expect(page.locator('app-inspector-ficha-movimiento')).toContainText(apellido + ' actual A');
      await page.keyboard.press('Escape');
      await expect(page.locator('app-inspector-ficha-movimiento')).toBeHidden();

      await app.getByRole('tab', { name: 'Explorador', exact: true }).click();
      const lista = app.locator('[data-slot=explorador-detalle]');
      const buscar = app.locator('[data-slot=explorador-busqueda]');
      await buscar.fill(apellido);
      await expect(lista.locator('[data-slot=explorador-abrir-movimiento]')).toHaveCount(3);
      await buscar.fill(apellido + ' actual');
      await expect(lista.locator('[data-slot=explorador-abrir-movimiento]')).toHaveCount(2);
      await expect(lista.getByRole('columnheader', { name: /\(COP\)/ })).toBeVisible();
      await expect(lista.locator('[data-slot=explorador-importe-original]')).toHaveCount(1);
      const filaUSD = lista.getByRole('row').filter({ hasText: apellido + ' actual B' });
      await expect(filaUSD).toContainText(/COP\s*1\D200\D000/);
      await expect(filaUSD.locator('[data-slot=explorador-importe-original]')).toHaveText(/USD\s*300[,.]00/);
      const downloadCsv = page.waitForEvent('download');
      await lista.getByRole('button', { name: 'Exportar CSV', exact: true }).click();
      const csv = await downloadCsv;
      const bytes = await readFile((await csv.path())!, 'utf8');
      const lineas = bytes.trim().split(/\r?\n/);
      expect(lineas).toHaveLength(3);
      expect(lineas[0]).toMatch(/;Moneda$/);
      expect(lineas.slice(1).every((linea) => linea.endsWith(';COP'))).toBe(true);
      expect(lineas.slice(1).reduce((suma, linea) => suma + Number(linea.split(';').at(-2)), 0)).toBe(
        -(fuerte + 1200000),
      );
      expect(bytes).toContain(apellido + ' actual A');
      expect(bytes).toContain(apellido + ' actual B');
      expect(bytes).not.toContain(apellido + ' anterior C');
      const downloadPdf = page.waitForEvent('download');
      await lista.getByRole('button', { name: 'Exportar PDF', exact: true }).click();
      const pdf = await downloadPdf;
      const archivo = await readFile((await pdf.path())!);
      expect(archivo.subarray(0, 5).toString()).toBe('%PDF-');
      expect(archivo.subarray(-20).toString()).toContain('%%EOF');
      await buscar.fill('');
      const comp = app.locator('[data-slot=comparacion-explorador-plegable]');
      await comp.locator('summary').click();
      const filtros = comp.locator('[data-slot=comparacion-periodica-filtros]');
      await filtros.getByRole('combobox', { name: /^Indicador/ }).focus();
      await page.keyboard.press('Enter');
      await page.getByRole('option', { name: /Promedio/ }).click();
      await filtros.getByRole('combobox', { name: /^Comparado/ }).click();
      await page.getByRole('option', { name: /Desde otra fecha/ }).click();
      await filtros.locator('input[type=date]').fill('2023-01-01');
      await filtros.locator('input[type=date]').blur();
      await expect(comp.locator('[data-slot=explorador-comparacion-rangos]')).toBeVisible();
      expect([a, b, c].reduce((sum, m) => sum + Number(m.amount.base.amount), 0)).toBe(fuerte + 1200000 + 10777);
    });

    test('selecciona mes con Spartan y cambia las posiciones de los periodos comparados', async ({ page }) => {
      const app = await entrar(page, 'reports?meses=1&mes=2024-02');
      const secciones = app.locator('[data-slot=reportes-control-panel]');
      await secciones.getByRole('button', { name: 'Flujo y presupuesto' }).click();
      const periodo = app.locator('[data-slot=periodo-de-flujo]');
      await expect(periodo.locator('time')).toHaveText(['2024-02-01', '2024-02-29']);
      const mesDeCierre = app.getByRole('combobox', { name: 'Mes de cierre del reporte' });
      await mesDeCierre.focus();
      await mesDeCierre.press('Enter');
      await page.getByRole('option', { name: 'marzo', exact: true }).click();
      await expect(periodo.locator('time')).toHaveText(['2024-03-01', '2024-03-31']);

      await secciones.getByRole('button', { name: 'Comparar periodos' }).click();
      const controles = app.locator('[data-slot=comparar-controles]');
      const base = controles.getByLabel('Mes base', { exact: true });
      const primera = controles.getByLabel('Mes de referencia', { exact: true });
      const segunda = controles.getByLabel('Segunda referencia (opcional)', { exact: true });
      await expect(base).toHaveValue('2024-03');
      await primera.fill('2024-02');
      await primera.dispatchEvent('change');
      await segunda.fill('2024-01');
      await segunda.dispatchEvent('change');
      const resultados = app.locator('[data-slot=etiquetas-de-comparacion]');
      await expect(resultados).toHaveCount(2);
      await expect(resultados.nth(0)).toContainText('2024-02-29');
      await expect(resultados.nth(1)).toContainText('2024-01-31');
      await controles.getByRole('button', { name: 'Intercambiar periodos' }).click();
      await expect(base).toHaveValue('2024-02');
      await expect(primera).toHaveValue('2024-03');
      await expect(resultados.nth(0)).toContainText('2024-03-31');
    });

    test('abre panel accesible, cancela sin guardar y guarda una gráfica que sobrevive recarga', async ({
      page,
      vigilancia,
      apiComo,
    }) => {
      const api = await apiComo('superadmin');
      const preferencias = await api.exigir<{ dashboardLayoutJson: string | null }>('GET', '/api/v1/preferences');
      try {
        const app = await entrar(page);
        await app.getByRole('tab', { name: 'Explorador', exact: true }).click();
        const abrir = app.locator('[data-tour=explorador-agregar]');
        const titulo = 'Cert gráfica ' + orientacion;
        const marca = vigilancia.marca();
        await abrir.focus();
        await abrir.press('Enter');
        const hoja = page.locator('[data-superficie=hoja]');
        await expect(hoja).toHaveAttribute('data-side', 'right');
        await expect
          .poll(async () => {
            const caja = await hoja.boundingBox();
            return caja !== null && caja.x > 0 && Math.abs(caja.x + caja.width - width) < 1 && caja.width <= 520;
          })
          .toBe(true);
        await expect.poll(() => hoja.evaluate((el) => el.contains(document.activeElement))).toBe(true);
        await page.keyboard.press('Escape');
        await expect(hoja).toBeHidden();
        await expect(abrir).toBeFocused();
        await abrir.press('Enter');
        await hoja.getByRole('button', { name: 'Cancelar', exact: true }).click();
        await expect(abrir).toBeFocused();
        expect(vigilancia.escriturasDesde(marca)).toEqual([]);
        await abrir.press('Enter');
        await hoja.getByRole('radio', { name: 'Torta y dona' }).click();
        await hoja.locator('input[name=titulo]').fill(titulo);
        await hoja.getByRole('button', { name: 'Guardar', exact: true }).click();
        await expect(hoja).toBeHidden();
        await expect(app.getByRole('heading', { name: titulo, exact: true })).toBeVisible();
        await expect.poll(() => vigilancia.exitosasDesde(marca).length).toBeGreaterThan(0);
        await page.reload({ waitUntil: 'domcontentloaded' });
        const tab = app.getByRole('tab', { name: 'Explorador', exact: true });
        if ((await tab.getAttribute('aria-selected')) !== 'true') await tab.click();
        await expect(app.getByRole('heading', { name: titulo, exact: true })).toBeVisible();

        await page.evaluate(await readFile(axeJs, 'utf8'));
        for (const nombre of ['Explorador', 'Resumen']) {
          const pestaña = app.getByRole('tab', { name: nombre, exact: true });
          if ((await pestaña.getAttribute('aria-selected')) !== 'true') await pestaña.click();
          await page.evaluate(() =>
            Promise.all(
              document
                .getAnimations()
                .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
                .map((a) => a.finished.catch(() => undefined)),
            ),
          );
          const graves = await page.evaluate(async () => {
            const axe = (window as any).axe;
            const { violations } = await axe.run();
            return violations
              .filter((v: any) => ['serious', 'critical'].includes(v.impact))
              .map((v: any) => ({
                id: v.id,
                nodes: v.nodes.map((n: any) => ({ target: n.target, details: n.failureSummary })),
              }));
          });
          expect(graves, nombre).toEqual([]);
        }
      } finally {
        await api.exigir('PUT', '/api/v1/preferences/dashboard-layout', {
          layoutJson: preferencias.dashboardLayoutJson,
        });
      }
    });

    test('lector no puede crear informes ni gráficas, exportar ni consultar movimientos', async ({
      apiComo,
      paginaComo,
    }) => {
      await configurarLimitado(await apiComo('superadmin'), [
        'dashboard.ver',
        'reportes.ver',
        'reportes.comparativo.ver',
      ]);
      const api = await iniciarApiComo('limitado');
      expect(
        (await api.llamar('POST', '/api/v1/movements/search', { page: { page: 1, size: 5 }, filter: {} })).estado,
      ).toBe(403);
      const page = await paginaComo('limitado');
      await page.setViewportSize({ width, height });
      const app = await entrar(page, 'reports?vista=builder');
      await expect(app.getByRole('tab', { name: 'Crear informe', exact: true })).toHaveCount(0);
      await app.getByRole('tab', { name: 'Explorador', exact: true }).click();
      await expect(app.locator('[data-tour=explorador-agregar]')).toHaveCount(0);
      await expect(app.getByRole('button', { name: /Exportar (CSV|PDF)/ })).toHaveCount(0);
      await expect(app.locator('[data-slot=comparacion-explorador-plegable]')).toHaveCount(0);
    });
  });
}
