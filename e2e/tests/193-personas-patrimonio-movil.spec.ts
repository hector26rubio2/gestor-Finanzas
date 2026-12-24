import { expect, test, type Page } from '../support/fixtures';
import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { hoy as hoyContable } from '../support/tablero';
import { ir } from '../support/ui';

const moneda = (amount: string, currency = 'COP') => ({ amount, currency });

async function sinRecorte(page: Page, slot: string) {
  const nodo = page.locator(`[data-slot=${slot}]`).first();
  await expect(nodo).toBeVisible();
  const box = await nodo.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
  const ancho = page.viewportSize()!.width;
  expect(box!.x).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width).toBeLessThanOrEqual(ancho + 1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBeLessThanOrEqual(1);
}

test('Personas y Patrimonio móvil: filtros, lecturas completas, ficha, archivo/reactivación reales y temas', async ({
  page,
  apiComo,
  semilla,
}) => {
  test.setTimeout(360000);
  test.skip(
    !/^finanzas_e2e_movil_personas_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
      !['localhost', '127.0.0.1'].includes(new URL(apiUrl).hostname),
    'Solo base local aislada',
  );
  const api = await apiComo('superadmin');
  const personaNombre = 'Persona Móvil Gestión y Relaciones Internacionales ' + identificadorDeCorrida;
  const archivoNombre = 'Persona para archivar ' + identificadorDeCorrida;
  const inversionNombre = 'ETF Inversión Internacional Diversificada Patrimonio ' + identificadorDeCorrida;
  const persona = await api.exigir('POST', '/api/v1/people', { displayName: personaNombre });
  const archivable = await api.exigir('POST', '/api/v1/people', { displayName: archivoNombre });
  const hoy = hoyContable();
  await api.exigir('POST', '/api/v1/loans', {
    date: hoy,
    direction: 2,
    counterparty: persona.id,
    amount: moneda('123456789'),
    account: semilla.cuentas.ahorros,
    product: 0,
  });
  const inversion = await api.exigir('POST', '/api/v1/investments', {
    name: inversionNombre,
    instrumentType: 'fund',
    currency: 'USD',
    risk: 2,
  });
  await api.exigir('POST', `/api/v1/investments/${inversion.id}/valuations`, {
    date: hoy,
    value: moneda('12345.67', 'USD'),
    source: 3,
  });
  const preferencias = await api.exigir('GET', '/api/v1/preferences');
  const bosque = {
    name: 'Bosque sintético',
    primary: '#136b47',
    accent: '#136b47',
    secondary: '#ecf5ee',
    text: '#14261a',
    surface: '#ffffff',
    background: '#f4f8f5',
    border: '#d6e5da',
    radius: 12,
    custom: true,
  };
  try {
    for (const tema of ['light', 'dark', 'custom'] as const) {
      await api.exigir('PUT', '/api/v1/preferences', {
        ...preferencias,
        theme: tema === 'dark' ? 'dark' : 'light',
        customThemeJson: tema === 'custom' ? JSON.stringify(bosque) : null,
      });
      for (const [width, height] of [
        [320, 720],
        [390, 844],
        [430, 932],
      ]) {
        await page.setViewportSize({ width, height });
        await page.emulateMedia({ reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
        await ir(page, 'people');
        if (tema === 'custom')
          await expect
            .poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--accent')))
            .toBe(bosque.accent);
        if (tema !== 'custom')
          await expect
            .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme))
            .toContain(tema);
        const buscador = page.locator('[data-slot=buscar-persona-movil] input');
        await buscador.fill('Gestion y Relaciones');
        const fila = page.locator('[data-slot=fila-de-persona]').filter({ hasText: personaNombre });
        await expect(fila).toHaveCount(1);
        await expect(fila).toContainText('123.456.789');
        await sinRecorte(page, 'fila-de-persona');
        await page.screenshot({ path: test.info().outputPath('personas-' + width + '-' + tema + '.png') });
        await fila.click();
        const ficha = page.locator('[data-slot=ficha-de-persona]');
        await expect(ficha).toBeVisible();
        await expect(ficha).toContainText(personaNombre);
        await expect(ficha).toContainText('COP');
        await sinRecorte(page, 'editar-persona');
        await page.keyboard.press('Escape');
        await expect(ficha).toBeHidden();
        await expect(fila).toBeFocused();

        await ir(page, 'portfolio');
        const filtro = page.locator('[data-slot=buscar-inversion-movil] input');
        await filtro.fill('Inversion Internacional');
        const filaInv = page.locator('[data-slot=fila-de-inversion]').filter({ hasText: inversionNombre });
        await expect(filaInv).toHaveCount(1);
        await expect(filaInv).toContainText('USD');
        await expect(filaInv).toContainText('12.345,67');
        await sinRecorte(page, 'fila-de-inversion');
        await page.screenshot({ path: test.info().outputPath('patrimonio-' + width + '-' + tema + '.png') });
        expect(
          await filaInv
            .locator('strong')
            .first()
            .evaluate((n) => getComputedStyle(n).textOverflow),
        ).not.toBe('ellipsis');
        await filaInv.click();
        const acciones = page.locator('[data-slot=acciones-del-detalle]');
        await expect(acciones).toBeVisible();
        await expect(acciones.getByRole('button', { name: 'Registrar operación' })).toBeVisible();
        await expect(acciones.getByRole('button', { name: 'Registrar valorización' })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(acciones).toBeHidden();
        await expect(filaInv).toBeFocused();
        const selector = page.locator('[data-slot=selector-grafica-movil-cartera]');
        const tabs = selector.getByRole('tab');
        await expect(tabs).toHaveCount(3);
        await tabs.nth(1).click();
        await expect(page.locator('[data-slot=costo-valor]')).toBeVisible();
        await tabs.nth(2).click();
        await expect(page.locator('[data-slot=evolucion-de-cartera]')).toBeVisible();
        await tabs.nth(0).click();
        await expect(page.locator('[data-slot=distribucion]')).toBeVisible();
        console.log(`Matriz móvil real ${width}x${height} ${tema}: Personas y Patrimonio OK`);
      }
      for (const [width, height] of [
        [768, 1024],
        [1024, 768],
      ]) {
        await page.setViewportSize({ width, height });
        await ir(page, 'people');
        const directorio = page.locator('[data-slot=directorio-personas-ultra]');
        await expect(directorio).toBeVisible();
        await directorio.locator('fin-search-field input').fill('Gestion y Relaciones');
        const fila = directorio.locator('[data-slot=fila-de-persona]').filter({ hasText: personaNombre });
        await expect(fila).toHaveCount(1);
        await fila.click();
        const dialogo = page.getByRole('dialog', { name: personaNombre });
        await expect(dialogo.getByRole('heading', { name: personaNombre })).toBeVisible();
        await expect(dialogo.getByRole('button', { name: 'Editar', exact: true })).toBeVisible();
        await page.keyboard.press('Escape');
        await ir(page, 'portfolio');
        const selector = page.locator('[data-slot=selector-grafica-de-cartera]');
        const tabs = selector.getByRole('tab');
        await expect(tabs).toHaveCount(3);
        await tabs.nth(1).click();
        await expect(page.locator('[data-slot=costo-valor]')).toBeVisible();
        await tabs.nth(2).click();
        await expect(page.locator('[data-slot=evolucion-de-cartera]')).toBeVisible();
        await tabs.nth(0).click();
        await expect(page.locator('[data-slot=distribucion]')).toBeVisible();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
        ).toBeLessThanOrEqual(1);
        console.log(`Matriz Tablet real ${width}x${height} ${tema}: Personas y Patrimonio OK`);
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await ir(page, 'people');
    await page.locator('[data-slot=buscar-persona-movil] input').fill(archivoNombre);
    await page.locator('[data-slot=fila-de-persona]').filter({ hasText: archivoNombre }).click();
    await page.locator('[data-slot=editar-persona]').click();
    await page.locator('[data-slot=cambiar-estado-persona]').click();
    const confirmar = page.getByRole('alertdialog');
    await expect(confirmar).toBeVisible();
    await confirmar.getByRole('button', { name: 'Archivar persona', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await api.exigir('GET', '/api/v1/people')).find((p: { id: string }) => p.id === archivable.id).isActive,
      )
      .toBe(false);
    await ir(page, 'people');
    await page.getByRole('tab', { name: 'Archivadas' }).click();
    await page.locator('[data-slot=buscar-persona-movil] input').fill(archivoNombre);
    await page.locator('[data-slot=fila-de-persona]').filter({ hasText: archivoNombre }).click();
    await page.locator('[data-slot=editar-persona]').click();
    await page.locator('[data-slot=cambiar-estado-persona]').click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Reactivar persona', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await api.exigir('GET', '/api/v1/people')).find((p: { id: string }) => p.id === archivable.id).isActive,
      )
      .toBe(true);

    const nombreCero = 'Posición sin saldo ' + identificadorDeCorrida;
    const cero = await api.exigir('POST', '/api/v1/investments', {
      name: nombreCero,
      instrumentType: 'fund',
      currency: 'COP',
      risk: 2,
    });
    await ir(page, 'portfolio');
    await page.locator('[data-slot=buscar-inversion-movil] input').fill(nombreCero);
    await page.locator('[data-slot=fila-de-inversion]').filter({ hasText: nombreCero }).click();
    await page.locator('[data-slot=opciones-de-ficha]').click({ timeout: 10000 });
    await page
      .locator('[data-slot=menu-de-ficha]')
      .getByRole('menuitem', { name: 'Archivar inversión' })
      .click({ timeout: 10000 });
    await page.getByRole('alertdialog').getByRole('button', { name: 'Archivar inversión', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await api.exigir('GET', '/api/v1/investments')).find((i: { id: string }) => i.id === cero.id).isActive,
      )
      .toBe(false);
    await page.locator('[data-slot=cambiar-estado-inversion]').click({ timeout: 10000 });
    await page.getByRole('alertdialog').getByRole('button', { name: 'Reactivar inversión', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await api.exigir('GET', '/api/v1/investments')).find((i: { id: string }) => i.id === cero.id).isActive,
      )
      .toBe(true);
    await page.getByRole('button', { name: 'Registrar operación' }).click();
    const cuenta = page.locator('[data-tour=form-operacion-cuenta]');
    await expect(cuenta).toContainText('Selecciona');
  } finally {
    await api.exigir('PUT', '/api/v1/preferences', preferencias);
  }
});
