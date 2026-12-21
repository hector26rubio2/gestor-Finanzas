import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { escribirComo } from '../support/tablero';
import { ir } from '../support/ui';

const roles = '/api/v1/superadmin/roles';
const flags = '/api/v1/superadmin/feature-flags';

async function medirSuperficie(page: import('@playwright/test').Page) {
  return page.locator('[data-slot=zona-de-seccion]').evaluate((zona) => ({
    superficie: { alto: zona.clientHeight, contenido: zona.scrollHeight, overflow: getComputedStyle(zona).overflowY },
    interiores: [...zona.querySelectorAll<HTMLElement>('[data-testid=table-scroll], [data-slot=table-container]')]
      .filter((x) => x.getClientRects().length > 0)
      .map((n) => ({ alto: n.clientHeight, contenido: n.scrollHeight, overflow: getComputedStyle(n).overflowY })),
  }));
}

test('Roles Ultrawide abre los permisos por módulo y filtra sin modificar el rol', async ({
  page,
  vigilancia,
}, info) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'admin?tab=roles');
  const sesion = await (await page.request.get(apiUrl + '/api/v1/session')).json();
  const nombre = `E2E Consulta de permisos ${identificadorDeCorrida}`;
  const alta = await escribirComo(page, 'POST', roles, {
    organizationId: sesion.organization.id,
    name: nombre,
    description: 'Rol sintético para probar la ficha de consulta',
    capabilities: [],
    permissions: ['movimientos.ver', 'movimientos.crear', 'cuentas.ver'],
  });
  expect(alta.estado).toBe(201);
  for (let i = 0; i < 6; i++) {
    const adicional = await escribirComo(page, 'POST', roles, {
      organizationId: sesion.organization.id,
      name: `ZZZ Rol ${i} ${identificadorDeCorrida}`,
      description: 'Rol adicional para validar la paginación',
      capabilities: [],
      permissions: [],
    });
    expect(adicional.estado).toBe(201);
  }
  await page.reload();
  const tabla = page.locator('[data-tour=admin-roles]');
  const revision = page.locator('[data-slot=revision-de-rol]');
  const botonDelRol = tabla.getByRole('button', { name: nombre, exact: true });
  await expect(botonDelRol).toBeVisible();
  const marca = vigilancia.marca();
  await botonDelRol.focus();
  await page.keyboard.press('Enter');
  await expect(botonDelRol).toHaveAttribute('aria-pressed', 'true');
  await expect(revision.getByText(nombre, { exact: true })).toBeVisible();
  await expect(revision.locator('summary')).toHaveCount(2);
  const busqueda = revision.locator('input');
  await busqueda.fill('movimientos.crear');
  await expect(revision.getByText('movimientos.crear', { exact: true })).toBeVisible();
  await expect(revision.getByText('cuentas.ver', { exact: true })).toHaveCount(0);
  const geometria = await page.locator('[data-slot=roles-espacio]').evaluate((el) => {
    const roles = el.querySelector('app-admin-panel')!.getBoundingClientRect();
    const ficha = el.querySelector('[data-slot=revision-de-rol]')!.getBoundingClientRect();
    return { ancho: el.clientWidth, scroll: el.scrollWidth, derecha: roles.right, inicioFicha: ficha.left };
  });
  expect(geometria.scroll).toBeLessThanOrEqual(geometria.ancho + 1);
  expect(geometria.derecha).toBeLessThan(geometria.inicioFicha);
  expect(vigilancia.escriturasDesde(marca)).toHaveLength(0);
  const superficie = await medirSuperficie(page);
  expect(superficie.superficie.contenido).toBeLessThanOrEqual(superficie.superficie.alto + 1);
  await info.attach('Geometria de scroll', { body: JSON.stringify(superficie), contentType: 'application/json' });
  await expect(page.locator('[data-slot=roles-espacio] app-admin-panel fin-pager')).toBeVisible();
  await info.attach('Roles Ultrawide', { body: await page.screenshot(), contentType: 'image/png' });
  await page.setViewportSize({ width: 820, height: 1080 });
  await expect(revision).not.toBeVisible();
});

test('Funcionalidades Ultrawide diferencia los tres ámbitos y conserva el bloqueo global', async ({
  page,
  vigilancia,
}, info) => {
  await page.setViewportSize({ width: 3440, height: 1080 });
  await ir(page, 'admin?tab=flags');
  const sesion = await (await page.request.get(apiUrl + '/api/v1/session')).json();
  const key = `e2e.alcance.${identificadorDeCorrida}`.toLowerCase();
  expect(
    (await escribirComo(page, 'PUT', `${flags}/${key}`, { organizationId: null, userId: null, isEnabled: false }))
      .estado,
  ).toBe(200);
  expect(
    (
      await escribirComo(page, 'PUT', `${flags}/${key}`, {
        organizationId: sesion.organization.id,
        userId: sesion.user.id,
        isEnabled: false,
      })
    ).estado,
  ).toBe(200);
  await page.reload();
  const alcance = page.locator('[data-slot=alcance-de-bandera]');
  const tabla = page.locator('[data-tour=admin-banderas]');
  const panel = page.locator('[data-slot=funcionalidades-espacio] app-admin-panel');
  await page.getByRole('textbox', { name: /Buscar funcionalidad/ }).fill(key);
  const marca = vigilancia.marca();
  await tabla.getByRole('button', { name: key, exact: true }).click();
  await expect(alcance.locator('dt').nth(0)).toContainText('Global');
  await expect(alcance.locator('dt').nth(1)).toContainText('Organización');
  await expect(alcance.locator('dt').nth(2)).toContainText('Usuario');
  await expect(alcance.locator('dt').nth(2)).toContainText('1');
  await expect(alcance.getByText('Desactivaciones guardadas: 1', { exact: true })).toBeVisible();
  await expect(alcance.getByText(/Bloqueada: la global está apagada/)).toBeVisible();
  await expect(tabla.getByRole('switch', { name: key + ' · ' + sesion.organization.name })).toBeDisabled();
  await page.getByRole('combobox', { name: /Filtrar funcionalidades por ámbito/ }).click();
  await page.getByRole('option', { name: 'Con reglas individuales' }).click();
  await expect(tabla.getByRole('button', { name: key, exact: true })).toBeVisible();
  expect(vigilancia.escriturasDesde(marca)).toHaveLength(0);
  const disposicion = await page.locator('[data-slot=funcionalidades-espacio]').evaluate((el) => {
    const tabla = el.querySelector('app-admin-panel')!.getBoundingClientRect();
    const ficha = el.querySelector('[data-slot=alcance-de-bandera]')!.getBoundingClientRect();
    return [el.clientWidth, el.scrollWidth, tabla.right, ficha.left];
  });
  expect(disposicion[1]).toBeLessThanOrEqual(disposicion[0] + 1);
  expect(disposicion[2]).toBeLessThan(disposicion[3]);
  const superficie = await medirSuperficie(page);
  expect(superficie.superficie.contenido).toBeLessThanOrEqual(superficie.superficie.alto + 1);
  await info.attach('Geometria de scroll', { body: JSON.stringify(superficie), contentType: 'application/json' });
  await info.attach('Funcionalidades Ultrawide', { body: await page.screenshot(), contentType: 'image/png' });
  await page.getByRole('combobox', { name: /Filtrar funcionalidades por ámbito/ }).click();
  await page.getByRole('option', { name: 'Todas las funcionalidades' }).click();
  await page.getByRole('textbox', { name: /Buscar funcionalidad/ }).clear();
  await page.setViewportSize({ width: 3440, height: 760 });
  await expect(tabla.locator('tbody tr').nth(8)).toBeAttached();
  const bandas = {
    cabecera: (await panel.locator(':scope > header').boundingBox())!.y,
    pie: (await panel.locator('fin-pager').boundingBox())!.y,
  };
  const desplazamiento = await tabla.evaluate((el) => {
    el.scrollTop = 160;
    return { alto: el.clientHeight, contenido: el.scrollHeight, posicion: el.scrollTop };
  });
  expect(desplazamiento.posicion).toBeGreaterThan(0);
  expect((await panel.locator(':scope > header').boundingBox())!.y).toBe(bandas.cabecera);
  expect((await panel.locator('fin-pager').boundingBox())!.y).toBe(bandas.pie);
  const sinScrollExterior = await medirSuperficie(page);
  expect(sinScrollExterior.superficie.contenido).toBeLessThanOrEqual(sinScrollExterior.superficie.alto + 1);
  await info.attach('Tabla con desplazamiento y cabecera fija', {
    body: JSON.stringify({ desplazamiento, bandas, zona: sinScrollExterior.superficie }),
    contentType: 'application/json',
  });
  const primerElemento = await tabla.locator('tbody tr').first().innerText();
  const siguiente = panel.locator('fin-pager').getByRole('button', { name: 'Siguiente', exact: true });
  await expect(siguiente).toBeEnabled();
  expect((await siguiente.boundingBox())!.height).toBeGreaterThanOrEqual(32);
  expect((await siguiente.boundingBox())!.height).toBeLessThanOrEqual(42);
  await siguiente.click();
  await expect(tabla.locator('tbody tr').first()).not.toHaveText(primerElemento);
  await expect.poll(() => tabla.evaluate((el) => el.scrollTop)).toBe(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(alcance).not.toBeVisible();
});

test('Escritorio guarda dos veces el mismo rol sin cerrar el editor', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await ir(page, 'admin?tab=roles');
  const sesion = await (await page.request.get(apiUrl + '/api/v1/session')).json();
  const nombre = 'E2E Editor persistente ' + identificadorDeCorrida;
  const alta = await escribirComo(page, 'POST', roles, {
    organizationId: sesion.organization.id,
    name: nombre,
    description: 'Inicial',
    capabilities: [],
    permissions: ['movimientos.ver'],
  });
  expect(alta.estado).toBe(201);
  await page.reload();
  await page
    .getByRole('row')
    .filter({ hasText: nombre })
    .getByRole('button', { name: /Editar/ })
    .click();
  const editor = page.locator('[data-slot="editor-rol-en-linea"]');
  const descripcion = editor.locator('textarea');
  const guardar = editor.getByRole('button', { name: /Guardar/ });
  await expect(guardar).toBeDisabled();
  for (const texto of ['Primer cambio', 'Segundo cambio']) {
    await descripcion.fill(texto);
    await expect(guardar).toBeEnabled();
    const respuesta = page.waitForResponse(
      (r) => new URL(r.url()).pathname.startsWith(roles + '/') && ['PUT', 'PATCH'].includes(r.request().method()),
    );
    await guardar.click();
    expect((await respuesta).ok()).toBe(true);
    await expect(guardar).toBeDisabled();
    await expect(editor).toBeVisible();
    await expect(editor.getByRole('status').filter({ hasText: 'Rol guardado.' })).toBeVisible();
    await expect(descripcion).toHaveValue(texto);
  }
  await editor.locator('[data-slot="cerrar-editor-rol"]').click();
  await expect(editor).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: nombre })).toContainText('Segundo cambio');
});
