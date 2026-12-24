import { expect, test, type Locator, type Page, type Response } from '@playwright/test';
import { apiUrl, webUrl } from '../support/entorno';
import { iniciarApiComo, contextoComo } from '../support/roles';
import { prepararContexto } from '../support/contexto';
import { generarNotificacionDeRoles } from '../support/notificaciones';

const segura = () =>
  /^finanzas_e2e_movil_pref_\d+$/.test(process.env.E2E_DB_NAME ?? '') &&
  [apiUrl, webUrl].every((u) => new URL(u).hostname === 'localhost');
async function ancho(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
}
async function tactil(l: Locator) {
  await expect(l).toBeVisible();
  const r = await l.boundingBox();
  expect(r?.height).toBeGreaterThanOrEqual(43.5);
  expect(r?.width).toBeGreaterThanOrEqual(43.5);
}
async function esperarLimite(r: Response) {
  const valor = r.headers()['retry-after'] ?? '60';
  const numero = Number(valor);
  await new Promise((resolve) =>
    setTimeout(resolve, Math.max(0, Number.isFinite(numero) ? numero * 1000 : Date.parse(valor) - Date.now()) + 1000),
  );
}
const esquema = (p: Page) =>
  p.waitForResponse((r) => r.url().includes('/me/import/schema') && r.request().method() === 'GET');
const previa = (p: Page) =>
  p.waitForResponse((r) => r.url().includes('/me/import/preview') && r.request().method() === 'POST');
async function abrirImportacion(page: Page, modo: RegExp) {
  const primera = esquema(page);
  await page.goto('/import');
  await page.locator('[data-tour=carga-modo]').getByRole('button', { name: modo }).click();
  let respuesta = await primera;
  while (respuesta.status() === 429) {
    await esperarLimite(respuesta);
    [respuesta] = await Promise.all([
      esquema(page),
      page.getByRole('button', { name: 'Reintentar formato', exact: true }).click(),
    ]);
  }
  expect(respuesta.ok()).toBe(true);
}
async function contextoTactil(browser: Parameters<typeof contextoComo>[0]) {
  const anterior = await contextoComo(browser, 'superadmin', 'block');
  const storageState = await anterior.storageState();
  await anterior.close();
  const contexto = await browser.newContext({
    storageState,
    baseURL: webUrl,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    serviceWorkers: 'block',
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  });
  await prepararContexto(contexto);
  return contexto;
}
async function activarImportacion() {
  const api = await iniciarApiComo('superadmin');
  const sesion = await api.exigir('GET', '/api/v1/session');
  await api.exigir('PUT', '/api/v1/superadmin/feature-flags/import', {
    organizationId: sesion.organization.id,
    userId: null,
    isEnabled: true,
  });
  return api;
}
for (const tema of ['Claro', 'Oscuro', 'Bosque QA Tablet']) {
  test(`Tablet vertical y horizontal comparte preferencias, avisos y carga ${tema}`, async ({ browser }, info) => {
    test.setTimeout(300_000);
    test.skip(!segura(), 'Solo carril PG descartable');
    await activarImportacion();
    const c = await contextoTactil(browser);
    const p = await c.newPage();
    p.setDefaultTimeout(15000);
    try {
      await p.setViewportSize({ width: 768, height: 1024 });
      if (tema.startsWith('Bosque')) {
        await p.goto('/settings?section=studio');
        const studio = p.locator('fin-theme-studio');
        await expect(studio).toBeVisible();
        await studio.locator('input[name=themeName]').fill(tema);
        await studio.getByLabel(/Principal/).fill('#136b47');
        const save = p.waitForResponse(
          (r) => r.url().endsWith('/api/v1/preferences') && r.request().method() === 'PUT',
        );
        await studio.getByRole('button', { name: 'Guardar y aplicar', exact: true }).click();
        expect((await save).ok()).toBe(true);
      } else {
        await p.goto('/settings');
        const m = p.locator('[data-tour=preferencias-modo]').getByRole('tab', { name: tema, exact: true });
        await expect(m).toBeVisible();
        const save = p.waitForResponse(
          (r) => r.url().endsWith('/api/v1/preferences') && r.request().method() === 'PUT',
        );
        await m.click();
        expect((await save).ok()).toBe(true);
      }
      await p.goto('/dashboard');
      await generarNotificacionDeRoles(p);
      for (const [width, height] of [
        [768, 1024],
        [1024, 768],
      ]) {
        await p.setViewportSize({ width, height });
        await p.goto('/settings');
        const tablet = p.locator('app-preferences-tableta');
        await expect(tablet).toBeVisible();
        await expect(tablet.locator('[data-slot=miniatura-tema]').first()).toBeVisible();
        await expect(tablet.locator('fin-theme-preview')).toHaveCount(0);
        if (tema.startsWith('Bosque'))
          await expect
            .poll(() => p.evaluate(() => document.documentElement.style.getPropertyValue('--accent')))
            .toBe('#136b47');
        else
          await expect(
            tablet.locator('[data-tour=preferencias-modo]').getByRole('tab', { name: tema, exact: true }),
          ).toHaveAttribute('aria-selected', 'true');
        const fuente = tablet
          .locator('fin-field')
          .filter({ hasText: 'Tipografía' })
          .locator('[data-slot=select-trigger]');
        await expect(fuente).toBeVisible();
        await expect(fuente).not.toHaveText('Seleccionar');
        await ancho(p);
        await p.screenshot({ path: info.outputPath(`tablet-pref-${width}.png`), animations: 'disabled' });
        await p.goto('/settings?section=categories');
        const categorias = tablet.locator('app-seccion-de-categorias');
        await expect(categorias).toBeVisible();
        const desactivar = categorias.getByTestId('desactivar-categoria').first();
        if (await desactivar.count()) {
          await expect(desactivar.locator('fin-icon[name=pause]')).toBeAttached();
        }
        await ancho(p);
        await p.screenshot({ path: info.outputPath(`tablet-cat-${width}.png`), animations: 'disabled' });
        await p.goto('/notifications');
        const notif = p.locator('[data-slot=notificaciones-tableta]');
        await expect(notif).toBeVisible();
        const barra = notif.locator('[data-slot=barra-de-avisos]');
        await expect(barra).toBeVisible();
        await expect(notif.locator('[data-slot=notificaciones-lista-agrupada]')).toBeVisible();
        const filtro = barra.locator('[data-slot=select-trigger]');
        await tactil(filtro);
        await filtro.click();
        await expect(p.getByRole('option').first()).toBeVisible();
        await p.getByRole('option').first().click();
        await barra.getByRole('tab', { name: 'Todas', exact: true }).click();
        const aviso = notif.locator('[data-slot=aviso-tableta]').first();
        await tactil(aviso);
        await aviso.click();
        if (width === 768) {
          await expect(notif.locator('[data-slot=panel-lateral]')).toBeVisible();
          await p.keyboard.press('Escape');
          await expect(notif.locator('[data-slot=panel-lateral]')).toBeHidden();
        } else await expect(notif.locator('[data-slot=lectura-persistente]')).toBeVisible();
        await ancho(p);
        await p.screenshot({ path: info.outputPath(`tablet-notif-${width}.png`), animations: 'disabled' });
        await abrirImportacion(p, /Crear manualmente/);
        const form = p.locator('#carga-registro-manual');
        await expect(form).toBeVisible();
        await expect(form.locator('fin-select').first()).toBeVisible();
        await expect(form.locator('select')).toHaveCount(0);
        const email = form.getByRole('textbox', { name: 'Correo', exact: true });
        await expect(email).toBeVisible();
        await email.fill('correo malo');
        expect(await email.getAttribute('type')).toBe('email');
        await expect(email).toHaveClass(/ng-invalid/);
        await ancho(p);
        await p.screenshot({ path: info.outputPath(`tablet-carga-${width}.png`), animations: 'disabled' });
      }
    } finally {
      await c.close();
    }
  });
}

test('Archivo JSON/CSV reales, email inválido visible antes de confirmar y registro manual nuevo limpio', async ({
  browser,
}, info) => {
  test.setTimeout(420_000);
  test.skip(!segura(), 'Solo carril PG descartable');
  const api = await activarImportacion();
  const c = await contextoTactil(browser);
  const p = await c.newPage();
  p.setDefaultTimeout(15000);
  const boton = (name: string) => p.getByRole('button', { name, exact: true });
  const cargar = async (name: string, body: string, mime: string) => {
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), boton('Elegir archivo').click()]);
    await chooser.setFiles({ name, mimeType: mime, buffer: Buffer.from(body) });
    await expect(p.locator('[data-tour=carga-fin]')).toBeVisible();
  };
  async function ver() {
    let r: Response;
    [r] = await Promise.all([previa(p), boton('Previsualizar').click()]);
    while (r.status() === 429) {
      await esperarLimite(r);
      [r] = await Promise.all([previa(p), boton('Previsualizar').click()]);
    }
    expect(r.ok()).toBe(true);
    await expect(p.locator('[data-slot=carga-previsualizacion]')).toBeVisible();
  }
  const confirmar = async () => {
    await p.locator('[data-slot=pasos-carga-movil] button').nth(1).click();
    let r: Response;
    do {
      await boton('Confirmar importación').click();
      const dialog = p.getByRole('button', { name: 'Importar', exact: true });
      await expect(dialog).toBeVisible();
      [r] = await Promise.all([
        p.waitForResponse(
          (resp) => new URL(resp.url()).pathname === '/api/v1/me/import' && resp.request().method() === 'POST',
        ),
        dialog.click(),
      ]);
      if (r.status() === 429) await esperarLimite(r);
    } while (r.status() === 429);
    expect(r.ok()).toBe(true);
    await expect(p.locator('[data-tour=carga-fin]')).toContainText(/Carga completada/);
  };
  try {
    await p.setViewportSize({ width: 320, height: 680 });
    await abrirImportacion(p, /Subir archivo/);
    const json = {
      schemaVersion: 1,
      baseCurrency: 'COP',
      accounts: [{ ref: 'cuenta', name: 'Cuenta QA Archivo JSON', kind: 'Savings', currency: 'COP' }],
      movements: [
        {
          ref: 'm1',
          date: '2026-01-03',
          kind: 'Expense',
          effect: 'Expense',
          flow: 'Outflow',
          amount: '12345',
          currency: 'COP',
          description: 'Compra QA Archivo JSON',
          accountRef: 'cuenta',
        },
      ],
    };
    await cargar('qa.json', JSON.stringify(json), 'application/json');
    await ver();
    await boton('Tabla').click();
    const tabla = p.locator('[data-slot=carga-previsualizacion] .tabla-carga').first();
    await expect(tabla).toContainText('Compra QA Archivo JSON');
    await expect(tabla).toContainText(/12[.,]?345/);
    await expect(tabla).toContainText('COP');
    await ancho(p);
    await p.screenshot({ path: info.outputPath('json-tabla-movil.png'), animations: 'disabled' });
    await confirmar();
    await abrirImportacion(p, /Subir archivo/);
    const tipo = p.locator('[data-tour=carga-datos] [data-slot=select-trigger]').first();
    if (await tipo.count()) {
      await tipo.click();
      await p.getByRole('option', { name: 'Personas', exact: true }).click();
    }
    await cargar('qa-invalido.csv', 'ref;name;email\nmail;QA Persona inválida;no-es-correo', 'text/csv');
    await ver();
    const vista = p.locator('[data-slot=carga-previsualizacion]');
    await expect(vista).toContainText(/correo|valor no válido/i);
    await expect(vista).toContainText(/Correo|email/i);
    await p.locator('[data-slot=pasos-carga-movil] button').nth(1).click();
    await expect(boton('Confirmar importación')).toBeDisabled();
    await boton('Vaciar').click();
    await cargar('qa-valido.csv', 'ref;name;email\nmail;QA Persona CSV;archivo.qa@example.test', 'text/csv');
    await ver();
    await confirmar();
    const personas = await api.exigir('GET', '/api/v1/people');
    expect(personas.some((x: any) => x.displayName === 'QA Persona CSV' && x.email === 'archivo.qa@example.test')).toBe(
      true,
    );
    expect(personas.some((x: any) => x.displayName === 'QA Persona inválida')).toBe(false);
    await abrirImportacion(p, /Crear manualmente/);
    const form = p.locator('#carga-registro-manual');
    await form.getByRole('textbox', { name: 'Referencia única', exact: true }).fill('manual');
    await form.getByRole('textbox', { name: 'Nombre', exact: true }).fill('QA Manual');
    await form.getByRole('textbox', { name: 'Correo', exact: true }).fill('correo no válido');
    await expect(boton('Agregar registro')).toBeDisabled();
    await form.getByRole('textbox', { name: 'Correo', exact: true }).fill('manual@example.test');
    await expect(boton('Agregar registro')).toBeEnabled();
    await boton('Agregar registro').click();
    await p.locator('[data-slot=pasos-carga-movil] button').first().click();
    await expect(form.getByRole('textbox', { name: 'Nombre', exact: true })).toHaveValue('');
    await expect(form.getByRole('textbox', { name: 'Nombre', exact: true })).toHaveClass(/ng-pristine/);
    await expect(form.getByRole('textbox', { name: 'Nombre', exact: true })).toHaveClass(/ng-untouched/);
    await ancho(p);
    await p.screenshot({ path: info.outputPath('manual-nuevo-limpio.png'), animations: 'disabled' });
  } finally {
    await c.close();
  }
});
