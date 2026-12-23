import { expect, test, type Locator, type Page, type Response } from '@playwright/test';
import { apiUrl, webUrl } from '../support/entorno';
import { iniciarApiComo, contextoComo, limitadoSin } from '../support/roles';
import { prepararContexto } from '../support/contexto';
import { generarNotificacionDeRoles } from '../support/notificaciones';

async function anchoCorrecto(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
}
async function respetarLimite(respuesta: Response): Promise<void> {
  const header = respuesta.headers()['retry-after'] ?? '60';
  const segundos = Number(header);
  const espera = Number.isFinite(segundos) ? segundos * 1000 : Math.max(0, Date.parse(header) - Date.now());
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, espera) + 1000));
}
async function tactil(locator: Locator) {
  await expect(locator).toBeVisible();
  const rect = await locator.boundingBox();
  expect(rect?.height).toBeGreaterThanOrEqual(43.5);
  expect(rect?.width).toBeGreaterThanOrEqual(43.5);
}

for (const tema of ['Claro', 'Oscuro', 'Bosque QA móvil']) {
  test(`Móvil a 320/390/430 — preferencias, avisos y carga — ${tema}`, async ({ browser }, info) => {
    test.setTimeout(240_000);
    test.skip(!/^finanzas_e2e_movil_pref_\d+$/.test(process.env.E2E_DB_NAME ?? ''), 'Base sintética exclusiva');
    for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
    const api = await iniciarApiComo('superadmin');
    const sesion = await api.exigir('GET', '/api/v1/session');
    await api.exigir('PUT', '/api/v1/superadmin/feature-flags/import', {
      organizationId: sesion.organization.id,
      userId: null,
      isEnabled: true,
    });
    const autenticado = await contextoComo(browser, 'superadmin', 'block');
    const storageState = await autenticado.storageState();
    await autenticado.close();
    const contexto = await browser.newContext({
      storageState,
      baseURL: webUrl,
      locale: 'es-CO',
      timezoneId: 'America/Bogota',
      serviceWorkers: 'block',
      hasTouch: true,
      isMobile: true,
    });
    await prepararContexto(contexto);
    const page = await contexto.newPage();
    page.setDefaultTimeout(15_000);
    const prohibidos: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/api/v1/superadmin/roles') && page.url().includes('/settings')) prohibidos.push(r.url());
    });
    const boton = (name: string) => page.getByRole('button', { name, exact: true });
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      if (tema.startsWith('Bosque')) {
        await page.goto('/settings?section=studio');
        await expect(page.locator('fin-theme-studio')).toBeVisible();
        await page.locator('input[name=themeName]').fill(tema);
        await page
          .locator('fin-theme-studio')
          .getByLabel(/Principal/)
          .fill('#136b47');
        const guardado = page.waitForResponse(
          (r) => r.url().endsWith('/api/v1/preferences') && r.request().method() === 'PUT',
        );
        await boton('Guardar y aplicar').click();
        expect((await guardado).ok()).toBe(true);
      } else {
        await page.goto('/settings');
        await page.locator('li[data-tour=preferencias-tema] button').click();
        const guardado = page.waitForResponse(
          (r) => r.url().endsWith('/api/v1/preferences') && r.request().method() === 'PUT',
        );
        await page.locator('[data-tour=preferencias-modo]').getByRole('tab', { name: tema, exact: true }).click();
        expect((await guardado).ok()).toBe(true);
        await expect(
          page.locator('[data-tour=preferencias-modo]').getByRole('tab', { name: tema, exact: true }),
        ).toHaveAttribute('aria-selected', 'true');
        await page.keyboard.press('Escape');
      }
      await page.goto('/dashboard');
      await generarNotificacionDeRoles(page);
      for (const width of [320, 390, 430]) {
        await page.setViewportSize({ width, height: width === 320 ? 680 : 844 });
        await page.goto('/settings');
        if (tema.startsWith('Bosque')) {
          await expect
            .poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--accent')))
            .toBe('#136b47');
        }
        const ficha = page.locator('li[data-tour=preferencias-tema] button');
        await tactil(ficha);
        await ficha.click();
        const radios = page.locator('[data-slot=hoja-de-tema] button[role=radio][data-slot=muestra-de-tema]');
        await expect(radios.first()).toBeVisible();
        if (!tema.startsWith('Bosque'))
          await expect(
            page.locator('[data-tour=preferencias-modo]').getByRole('tab', { name: tema, exact: true }),
          ).toHaveAttribute('aria-selected', 'true');
        else await expect(radios.filter({ hasText: tema })).toHaveAttribute('aria-checked', 'true');
        await expect(
          page.locator('[data-slot=hoja-de-tema] button[data-slot=muestra-de-tema][tabindex="0"]'),
        ).toHaveCount(1);
        await tactil(radios.first());
        await anchoCorrecto(page);
        await expect(radios.first()).toBeInViewport();
        await page.screenshot({ path: info.outputPath(`temas-${width}.png`), animations: 'disabled' });
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: /Tipografía/ }).click();
        const seleccion = page.locator('[data-slot=opciones-de-seleccion] [aria-checked=true]');
        await expect(seleccion).toBeVisible();
        await expect(seleccion).not.toHaveText('Seleccionar');
        await tactil(seleccion);
        await page.keyboard.press('Escape');
        await page.goto('/settings?section=organization');
        await expect(page.locator('#formulario-de-invitacion')).toBeVisible();
        expect(prohibidos).toHaveLength(0);
        await anchoCorrecto(page);
        await page.goto('/settings?section=categories');
        await expect(page.getByTestId('nueva-categoria')).toBeVisible();
        await tactil(page.getByTestId('nueva-categoria'));
        await anchoCorrecto(page);
        await page.screenshot({ path: info.outputPath(`categorias-${width}.png`) });
        await page.goto('/notifications');
        const avisos = page.locator('[data-slot=notificaciones-movil]');
        await expect(avisos).toBeVisible();
        await expect(avisos.locator('[data-slot=categorias-laterales]')).toHaveCount(0);
        const categoria = avisos.locator('[data-slot=filtro-categoria-movil] [data-slot=select-trigger]');
        await tactil(categoria);
        await expect
          .poll(() => categoria.locator('hlm-select-value').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
          .toBe(true);
        await categoria.click();
        await expect(page.getByRole('option').first()).toBeVisible();
        await page.getByRole('option').first().click();
        const aviso = avisos.locator('[data-slot=aviso-movil] > button').first();
        await avisos.getByRole('tab', { name: 'Todas', exact: true }).click();
        await tactil(aviso);
        await aviso.click();
        const detalleAviso = page.getByRole('heading', { name: 'Notificación', exact: true, level: 2 });
        await expect(detalleAviso).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(detalleAviso).toBeHidden();
        await expect.poll(() => avisos.evaluate((el) => el.contains(document.activeElement))).toBe(true);
        await anchoCorrecto(page);
        await page.screenshot({ path: info.outputPath(`avisos-${width}.png`) });
        const formatoInicial = page.waitForResponse(
          (r) => r.url().includes('/me/import/schema') && r.request().method() === 'GET',
        );
        await page.goto('/import');
        const nav = page.locator('[data-slot=pasos-carga-movil]');
        const pasos = nav.getByRole('button');
        const preparar = page.locator('[data-tour=carga-datos]');
        const resumen = page.locator('[data-tour=carga-fin]');
        const vista = page.locator('[data-slot=carga-previsualizacion]');
        await expect(nav).toBeVisible();
        await expect(pasos.nth(0)).toHaveAttribute('aria-current', 'step');
        await expect(pasos.nth(1)).toBeDisabled();
        await expect(pasos.nth(2)).toBeDisabled();
        await expect(preparar).toBeVisible();
        await expect(resumen).toBeHidden();
        await expect(vista).toBeHidden();
        await tactil(pasos.first());
        await preparar.getByRole('button', { name: /Pegar/ }).first().click();
        let formato = await formatoInicial;
        while (formato.status() === 429) {
          await expect(preparar.locator('[data-slot=error-preparacion-movil]')).toBeVisible();
          await respetarLimite(formato);
          [formato] = await Promise.all([
            page.waitForResponse((r) => r.url().includes('/me/import/schema') && r.request().method() === 'GET'),
            preparar.getByRole('button', { name: 'Reintentar formato', exact: true }).click(),
          ]);
        }
        expect(formato.ok()).toBe(true);
        const entrada = preparar.locator('textarea').first();
        await entrada.fill('{');
        await preparar.getByRole('button', { name: /Agregar datos/ }).click();
        await expect(preparar.locator('[data-slot=error-preparacion-movil]')).toBeVisible();
        await anchoCorrecto(page);
        await page.screenshot({ path: info.outputPath(`error-carga-${width}.png`) });
        await entrada.fill(
          JSON.stringify({
            schemaVersion: 1,
            baseCurrency: 'COP',
            accounts: [{ ref: 'movil', name: 'Banco QA móvil', kind: 'Savings', currency: 'COP' }],
          }),
        );
        await preparar.getByRole('button', { name: /Agregar datos/ }).click();
        await expect(resumen).toBeVisible();
        await expect(preparar).toBeHidden();
        await expect(pasos.nth(1)).toHaveAttribute('aria-current', 'step');
        await page.screenshot({ path: info.outputPath(`resumen-carga-${width}.png`) });
        const previa = page.waitForResponse(
          (r) => r.url().includes('/me/import/preview') && r.request().method() === 'POST',
        );
        await resumen.getByRole('button', { name: /Previsualizar/ }).click();
        let respuestaPrevia = await previa;
        while (respuestaPrevia.status() === 429) {
          await respetarLimite(respuestaPrevia);
          [respuestaPrevia] = await Promise.all([
            page.waitForResponse((r) => r.url().includes('/me/import/preview') && r.request().method() === 'POST'),
            resumen.getByRole('button', { name: /Previsualizar/ }).click(),
          ]);
        }
        expect(respuestaPrevia.ok()).toBe(true);
        await expect(vista).toBeVisible();
        await expect(pasos.nth(2)).toHaveAttribute('aria-current', 'step');
        await vista.locator('details.filtros-movil > summary').click();
        const buscar = vista.getByRole('searchbox');
        await tactil(buscar);
        await buscar.fill('Banco QA móvil');
        await expect(vista.getByRole('button', { name: /Limpiar/ })).toBeEnabled();
        await vista.getByRole('button', { name: /Limpiar/ }).click();
        await expect(buscar).toBeFocused();
        await vista.locator('details.filtros-movil > summary').click();
        await expect(buscar).toBeHidden();
        await vista.getByRole('button', { name: 'Mapa', exact: true }).click();
        const mapa = vista.getByRole('region', { name: 'Mapa de relaciones de la carga' });
        await expect(mapa).toBeVisible();
        expect((await mapa.boundingBox())?.height).toBeGreaterThan(250);
        await tactil(mapa.getByRole('button', { name: 'Acercar mapa' }));
        await mapa.getByRole('button', { name: 'Acercar mapa' }).tap();
        await mapa.getByRole('button', { name: 'Ajustar al panel' }).tap();
        await anchoCorrecto(page);
        await page.screenshot({ path: info.outputPath(`mapa-carga-${width}.png`) });
        await pasos.first().click();
        await expect(preparar).toBeVisible();
        await preparar
          .getByRole('button', { name: /manual/i })
          .first()
          .click();
        await anchoCorrecto(page);
        await preparar
          .getByRole('button', { name: /Subir archivo/ })
          .first()
          .click();
        await expect(preparar.getByRole('button', { name: 'Elegir archivo' })).toBeVisible();
      }
      expect(prohibidos).toHaveLength(0);
    } finally {
      await contexto.close();
    }
  });
}

// El catálogo de invitación no requiere el permiso de administrar roles globales.
test('Preferencias: catálogo org scoped con permisos de invitación, sin superadmin', async ({ browser }) => {
  test.skip(!/^finanzas_e2e_movil_pref_\d+$/.test(process.env.E2E_DB_NAME ?? ''), 'Base sintética exclusiva');
  for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
  const admin = await iniciarApiComo('superadmin');
  const activa = await admin.exigir('GET', '/api/v1/session');
  await admin.exigir('POST', '/api/v1/superadmin/roles', {
    organizationId: activa.organization.id,
    name: 'Invitable QA móvil',
    description: 'Rol sintético',
    capabilities: [],
    permissions: ['dashboard.ver'],
  });
  await limitadoSin(admin);
  const limitado = await iniciarApiComo('limitado');
  const sesion = await limitado.exigir('GET', '/api/v1/session');
  expect(sesion.permissions).toContain('organizacion.miembros.crear');
  expect(sesion.permissions.some((p: string) => p.startsWith('administracion.'))).toBe(false);
  const contexto = await contextoComo(browser, 'limitado', 'block');
  try {
    const page = await contexto.newPage();
    await page.setViewportSize({ width: 390, height: 844 });
    const globales: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/api/v1/superadmin/roles')) globales.push(r.url());
    });
    const roles = page.waitForResponse(
      (r) => r.url().endsWith('/api/v1/organization/members/roles') && r.request().method() === 'GET',
    );
    await page.goto('/settings?section=organization');
    expect((await roles).status()).toBe(200);
    await expect(page.locator('#formulario-de-invitacion')).toBeVisible();
    await page.locator('[data-tour=preferencias-invitar-rol] [data-slot=select-trigger]').click();
    await expect(page.getByRole('option', { name: 'Invitable QA móvil', exact: true })).toBeVisible();
    expect(globales).toHaveLength(0);
    await anchoCorrecto(page);
  } finally {
    await contexto.close();
  }
});
