import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../support/fixtures';
import { apiUrl, webUrl } from '../support/entorno';
import { iniciarApiComo, paginaComo } from '../support/roles';
import { ir } from '../support/ui';

async function comprobarPunteroYEscritura(page: Page, campo: Locator, texto: string, marco = campo) {
  await expect(campo).toBeVisible();
  await marco.scrollIntoViewIfNeeded();
  const caja = (await campo.boundingBox())!;
  const cajaMarco = (await marco.boundingBox())!;
  const punto = (x: number, y: number) =>
    marco.evaluate(
      (borde, p) => {
        const objetivo = document.elementFromPoint(p.x, p.y);
        if (!objetivo) return { cursor: '', etiqueta: '', slot: '', dentro: false, editable: false };
        return {
          cursor: getComputedStyle(objetivo).cursor,
          etiqueta: objetivo.tagName.toLowerCase(),
          slot: objetivo.getAttribute('data-slot') ?? '',
          dentro: borde.contains(objetivo),
          editable: objetivo.matches('input, textarea, [contenteditable=true]'),
        };
      },
      { x, y },
    );
  let x = caja.x + caja.width / 2;
  let borde = cajaMarco.y + 1;
  const centro = caja.y + caja.height / 2;
  const cursorEnBorde = async () => {
    const resultado = await punto(x, borde);
    if (!resultado.dentro) return resultado;
    if (resultado.cursor === 'default' || (resultado.cursor === 'auto' && !resultado.editable)) return 'flecha';
    return resultado;
  };

  await page.mouse.move(x, borde);
  await expect.poll(cursorEnBorde).toBe('flecha');
  const lecturaBorde = await punto(x, borde);
  await page.mouse.move(x, centro);
  await expect.poll(() => punto(x, centro)).toMatchObject({ cursor: 'text', dentro: true, editable: true });
  console.log(
    'Contorno, superficie editable:',
    JSON.stringify({ borde: lecturaBorde, centro: await punto(x, centro) }),
  );

  await page.mouse.click(x, centro);
  await expect(campo).toBeFocused();
  await campo.pressSequentially(texto);
  await expect(campo).toHaveValue(texto);
  await marco.scrollIntoViewIfNeeded();
  const actual = (await marco.boundingBox())!;
  const entradaActual = (await campo.boundingBox())!;
  x = entradaActual.x + entradaActual.width / 2;
  borde = actual.y + 1;
  await page.mouse.move(x, borde);
  await expect.poll(cursorEnBorde).toBe('flecha');
  await expect(campo).toBeFocused();
}

test('Tableta: el textarea nativo de Carga no deja cursor de edición en su borde', async ({ browser }) => {
  const db = process.env.E2E_DB_NAME ?? '';
  test.skip(
    !/^finanzas_e2e_[a-z0-9_]+$/.test(db) ||
      !process.env.E2E_DB_CONTAINER ||
      process.env.E2E_DB_CONTAINER === 'finanzas-postgres' ||
      !process.env.E2E_DB_PORT ||
      process.env.E2E_DB_PORT === '5433' ||
      new URL(apiUrl).port === '5198',
    'Requiere API y PostgreSQL descartables explícitos',
  );
  for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
  const api = await iniciarApiComo('superadmin');
  const session = await api.exigir('GET', '/api/v1/session');
  const org: string = session.organization.id;
  expect(org).toMatch(/^[0-9a-f-]{36}$/i);
  await api.exigir('PUT', '/api/v1/superadmin/feature-flags/import', {
    organizationId: org,
    userId: null,
    isEnabled: true,
  });
  const { page, cerrar } = await paginaComo(browser, 'superadmin');
  let escrituras = 0;
  await page.route(/\/api\/v1\/me\/import(?:\/preview)?(?:\?|$)/, (ruta) => {
    if (ruta.request().method() === 'POST') {
      escrituras++;
      return ruta.abort();
    }
    return ruta.continue();
  });
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 768, height: 1024 });
    await ir(page, 'import');
    await page.getByRole('button', { name: 'Pegar datos', exact: true }).click();
    const campo = page.locator('textarea[aria-label="Datos para pegar"]');
    await expect(campo).toBeVisible();
    const contorno = campo.locator('xpath=ancestor::*[@data-slot="contorno-editable" or @data-slot="input-group"] [1]');
    await comprobarPunteroYEscritura(
      page,
      campo,
      'Texto ficticio para probar',
      (await contorno.count()) ? contorno : campo,
    );
    expect(escrituras).toBe(0);
  } finally {
    await cerrar();
  }
});

test('Escritorio: la búsqueda de la paleta conserva puntero, foco y escritura', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await ir(page, 'dashboard');
  await page.keyboard.press('Control+k');
  const campo = page.locator('hlm-command-input input');
  await comprobarPunteroYEscritura(page, campo, 'Movimiento', page.locator('hlm-command-input hlm-input-group'));
  await page.keyboard.press('Escape');
  await expect(campo).toHaveCount(0);
});
