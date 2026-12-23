import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';
import { apiUrl, webUrl } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { configurarLimitado, iniciarApiComo } from '../support/roles';
import { prepararContexto } from '../support/contexto';
import { ir } from '../support/ui';

const segura = () =>
  /^finanzas_e2e_cert_preferencias_\d+$/.test(process.env.E2E_DB_NAME ?? '') &&
  [apiUrl, webUrl].every((url) => new URL(url).hostname === 'localhost');
const axeJs = createRequire(resolve('package.json')).resolve('axe-core/axe.min.js');

async function entrar(page: Page) {
  await ir(page, 'settings');
  const bienvenida = page.getByRole('dialog', { name: 'Bienvenido a Finanzas' });
  if (await bienvenida.isVisible()) await bienvenida.getByRole('button', { name: 'Entendido' }).click();
  const app = page.locator('app-preferences-tableta');
  await expect(app).toBeVisible();
  return app;
}

for (const [width, height, orientacion] of [
  [768, 1024, 'vertical'],
  [1024, 768, 'horizontal'],
] as const) {
  test.describe('Certificación Preferencias Tableta ' + orientacion, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
    test.beforeEach(() => test.skip(!segura(), 'Solo cuenta, API y PostgreSQL descartables'));

    test('guarda la densidad y un tema propio que sobreviven recarga en API local', async ({
      page,
      apiComo,
      vigilancia,
    }) => {
      const api = await apiComo('superadmin');
      const app = await entrar(page);
      const apariencia = app.locator('app-preferencias-tableta-apariencia');
      await expect(apariencia.locator('fin-theme-preview')).toHaveCount(0);
      const densidad = apariencia.getByRole('tab', {
        name: orientacion === 'vertical' ? 'Compacta' : 'Cómoda',
        exact: true,
      });
      const marca = vigilancia.marca();
      await densidad.click();
      await expect.poll(() => vigilancia.exitosasDesde(marca, /PUT .*\/preferences$/).length).toBe(1);
      const valorDensidad = (await api.exigir('GET', '/api/v1/preferences')).density;
      expect(valorDensidad).toBe(orientacion === 'vertical' ? 'compact' : 'comfortable');
      await page.reload();
      await expect(densidad).toHaveAttribute('aria-selected', 'true');
      await apariencia.getByRole('button', { name: /Crear o editar mi tema/ }).click();
      const studio = app.locator('fin-theme-studio');
      const nombre = 'Tema Tablet ' + orientacion;
      const tonalidad = orientacion === 'vertical' ? '#136b47' : '#284884';
      await studio.locator('input[name=themeName]').fill(nombre);
      await studio.getByLabel(/Principal/).fill(tonalidad);
      await expect(studio.locator('fin-theme-preview')).toContainText(nombre);
      const borrador = await api.exigir('GET', '/api/v1/preferences');
      expect(borrador.customThemeJson ?? '').not.toContain(nombre);
      const guardado = page.waitForResponse(
        (r) => r.url().endsWith('/api/v1/preferences') && r.request().method() === 'PUT' && r.ok(),
      );
      await studio.getByRole('button', { name: 'Guardar y aplicar' }).click();
      await guardado;
      const persistido = await api.exigir('GET', '/api/v1/preferences');
      expect(JSON.parse(persistido.customThemeJson)).toMatchObject({ name: nombre, primary: tonalidad });
      await ir(page, 'settings?section=studio');
      await expect(studio.locator('input[name=themeName]')).toHaveValue(nombre);
      await expect(studio.getByLabel(/Principal/)).toHaveValue(tonalidad);
    });

    test('navega por Categorías y Datos y sesión con teclado, sin violaciones graves', async ({ page, apiComo }) => {
      const api = await apiComo('superadmin');
      const nombre = '000 Categoría cert ' + orientacion;
      await api.exigir('POST', '/api/v1/categories', { name: nombre, type: 2, color: '#7c3aed', icon: 'cart' });
      const app = await entrar(page);
      await page.evaluate(readFileSync(axeJs, 'utf8'));
      async function auditar(seccion: string) {
        await page.evaluate(() =>
          Promise.all(
            document
              .getAnimations()
              .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
              .map((a) => a.finished.catch(() => undefined)),
          ),
        );
        const graves = await page.evaluate(async () => {
          const { violations } = await (window as any).axe.run();
          return violations
            .filter((v: any) => ['critical', 'serious'].includes(v.impact))
            .map((v: any) => [v.id, v.nodes.map((n: any) => [n.target, n.failureSummary])]);
        });
        expect.soft(graves, seccion).toEqual([]);
      }
      await auditar('Apariencia');
      const categoria = app.getByRole('button', { name: /Categorías y límites/ });
      await categoria.focus();
      await categoria.press('Enter');
      const panel = app.locator('app-seccion-de-categorias');
      await expect(panel).toBeVisible();
      await panel.getByRole('tab', { name: /Gastos/i }).click();
      await expect(panel.getByText(nombre, { exact: true })).toBeVisible();
      await auditar('Categorías');
      const datos = app.getByRole('button', { name: 'Datos y sesión' });
      await datos.focus();
      await datos.press('Enter');
      await expect(datos).toHaveAttribute('aria-current', 'page');
      const cerrar = app.getByRole('button', { name: 'Cerrar sesión' });
      await cerrar.focus();
      await expect(cerrar).toBeFocused();
      await auditar('Datos y sesión');
    });

    test('Datos y sesión cierra una sesión ficticia independiente', async ({ browser }) => {
      const api = await iniciarApiComo('colaborador');
      const contexto = await browser.newContext({
        storageState: api.estadoDeAlmacenamiento(),
        baseURL: webUrl,
        viewport: { width, height },
        locale: 'es-CO',
        timezoneId: 'America/Bogota',
      });
      try {
        await prepararContexto(contexto);
        const page = await contexto.newPage();
        page.setDefaultTimeout(8000);
        const app = await entrar(page);
        await app.getByRole('button', { name: 'Datos y sesión' }).click();
        const cerrar = app.getByRole('button', { name: 'Cerrar sesión' });
        await cerrar.focus();
        await cerrar.press('Enter');
        await expect(page).toHaveURL(/\/login/);
        expect((await api.llamar('GET', '/api/v1/session')).estado).toBe(401);
      } finally {
        await contexto.close();
      }
    });

    test('lector conserva sesión y lectura, sin edición de preferencia ni Tema propio', async ({
      apiComo,
      paginaComo,
    }) => {
      await configurarLimitado(await apiComo('superadmin'), ['dashboard.ver', 'preferencias.ver']);
      const page = await paginaComo('limitado');
      await page.setViewportSize({ width, height });
      const app = await entrar(page);
      const aspecto = app.locator('app-preferencias-tableta-apariencia');
      await expect(aspecto.getByRole('button', { name: 'Ciruela', exact: true })).toBeDisabled();
      await expect(aspecto.getByRole('combobox', { name: /Idioma/ })).toBeDisabled();
      await expect(aspecto.getByRole('button', { name: /Crear o editar mi tema/ })).toHaveCount(0);
      await expect(app.getByRole('button', { name: /Categorías y límites/ })).toHaveCount(0);
      for (const privada of ['studio', 'categories']) {
        await ir(page, 'settings?section=' + privada);
        await expect(app.locator('app-preferencias-tableta-apariencia')).toBeVisible();
        await expect(app.locator('fin-theme-studio, app-seccion-de-categorias')).toHaveCount(0);
      }
      await app.getByRole('button', { name: 'Datos y sesión' }).press('Enter');
      await expect(app.getByRole('button', { name: 'Cerrar sesión' })).toBeEnabled();
    });
  });
}
