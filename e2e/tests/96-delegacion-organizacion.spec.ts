import type { ClienteApi } from '../support/api';
import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { escribirComo } from '../support/tablero';
import { ir } from '../support/ui';
import { configurarLimitado, nombreDelRolLimitado, paginaComo, permisosPorDefectoDelLimitado } from '../support/roles';

const gestionLocal = 'administracion.organizacion.gestionar';

async function delegarGestionLocal(global: ClienteApi, permisos: readonly string[]): Promise<void> {
  const sesion = await global.exigir<{ organization: { id: string } }>('GET', '/api/v1/session');
  const organizacion = sesion.organization.id;
  const roles = await global.exigir<{ items: { id: string; name: string }[] }>(
    'GET',
    `/api/v1/superadmin/roles?organizationId=${organizacion}&size=100`,
  );
  const rol = roles.items.find((item) => item.name === nombreDelRolLimitado);
  if (!rol) throw new Error(`No existe el rol ${nombreDelRolLimitado} en la organización de la corrida.`);
  await global.exigir('PUT', `/api/v1/superadmin/organizations/${organizacion}/delegations/role/${rol.id}`, {
    permissions: [...permisos],
  });
}

async function prepararAdministradorLocal(
  global: ClienteApi,
  limitado: ClienteApi,
  permisos: readonly string[],
): Promise<void> {
  await configurarLimitado(global, permisos);
  await delegarGestionLocal(global, [gestionLocal]);
  await expect
    .poll(async () => (await limitado.exigir<{ permissions: string[] }>('GET', '/api/v1/session')).permissions, {
      message: 'la delegación vigente debe llegar a la sesión de e2e-limitado',
    })
    .toContain(gestionLocal);
}

async function restablecerLimitado(global: ClienteApi): Promise<void> {
  await delegarGestionLocal(global, []);
  await configurarLimitado(global);
}

test('Superadministración elige una organización y delega sobre un rol concreto', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await ir(page, 'admin');
  const sesion = await (await page.request.get(apiUrl + '/api/v1/session')).json();
  const nombre = 'E2E Delegación ' + identificadorDeCorrida;
  const alta = await escribirComo(page, 'POST', '/api/v1/superadmin/roles', {
    organizationId: sesion.organization.id,
    name: nombre,
    capabilities: [],
    permissions: ['movimientos.ver'],
  });
  expect(alta.estado).toBe(201);
  await page.getByRole('button', { name: 'Delegación', exact: true }).click();
  const panel = page.getByRole('region', { name: 'Delegación por organización' });
  await panel.getByRole('combobox', { name: 'Organización de la delegación' }).click();
  await page.getByRole('option', { name: sesion.organization.name, exact: true }).click();
  await panel.getByRole('combobox', { name: 'Rol o persona' }).click();
  await page.getByRole('option', { name: 'Rol: ' + nombre, exact: true }).click();
  const opcion = panel.getByRole('checkbox', { name: 'Gestionar roles y permisos de esta organización' });
  await opcion.check();
  await panel.getByRole('button', { name: 'Guardar permisos' }).click();
  await expect(panel.getByRole('status')).toHaveText('Permisos guardados.');
  const data = await (
    await page.request.get(apiUrl + '/api/v1/superadmin/organizations/' + sesion.organization.id + '/delegations')
  ).json();
  const rol = data.find((x: { name: string }) => x.name === nombre);
  expect(rol.permissions).toEqual(['administracion.organizacion.gestionar']);
  await opcion.uncheck();
  await panel.getByRole('button', { name: 'Guardar permisos' }).click();
  await expect(panel.getByRole('status')).toHaveText('Permisos guardados.');
  await expect(opcion).not.toBeChecked();
});

test('La misma consola muestra las secciones locales sin abrir el alcance global al revisor', async ({
  browser,
  apiComo,
}) => {
  const global = await apiComo('superadmin');
  await prepararAdministradorLocal(global, await apiComo('limitado'), [
    ...permisosPorDefectoDelLimitado,
    'administracion.organizacion.gestionar',
    'administracion.organizaciones.listar',
    'administracion.roles.editar',
    'administracion.plataforma.acceder',
  ]);
  const { page, cerrar } = await paginaComo(browser, 'limitado');
  try {
    await page.setViewportSize({ width: 1280, height: 720 });
    const requests: string[] = [];
    const responses = new Map<string, number>();
    page.on('response', (r) => responses.set(new URL(r.url()).pathname, r.status()));
    page.on('request', (r) => requests.push(new URL(r.url()).pathname));
    await ir(page, 'admin');
    const nav = page.locator('[data-slot="riel-de-admin"]');
    const tabs = ['Resumen', 'Usuarios', 'Roles y capacidades', 'Funcionalidades', 'Auditoría', 'Errores'];
    await expect(nav.getByRole('button', { name: 'Delegación' })).toHaveCount(0);
    await expect(nav.getByRole('button', { name: 'Organizaciones', exact: true })).toHaveCount(0);
    await expect(page.locator('app-selector-de-organizacion').getByRole('combobox')).toHaveCount(0);
    for (const name of tabs) {
      const tab = nav.getByRole('button', { name, exact: true });
      await tab.click();
      await expect(tab).toHaveAttribute('aria-current', 'page');
      if (name === 'Funcionalidades') {
        await expect(page.getByRole('columnheader', { name: 'Global', exact: true })).toHaveCount(0);
        await expect(
          page.getByRole('table', { name: 'Funcionalidades' }).getByRole('row').filter({ hasText: 'dashboard' }),
        ).toBeVisible();
      }
    }
    await expect.poll(() => requests.some((r) => r === '/api/v1/organization/administration/errors')).toBe(true);
    const prefijo = '/api/v1/organization/administration/';
    for (const ruta of ['users', 'roles', 'audit', 'errors', 'feature-flags']) {
      await expect.poll(() => responses.get(prefijo + ruta)).toBe(200);
    }
    const flags = await (await page.request.get(apiUrl + prefijo + 'feature-flags')).json();
    expect(flags).toEqual(expect.arrayContaining([expect.objectContaining({ key: 'dashboard' })]));
    expect(flags.every((flag: { organizationId: string | null }) => flag.organizationId)).toBe(true);
    const usuariosLocales = await (await page.request.get(apiUrl + prefijo + 'users')).json();
    const rolesLocales = await (await page.request.get(apiUrl + prefijo + 'roles')).json();
    expect(usuariosLocales.items.length).toBeGreaterThan(0);
    expect(rolesLocales.items.length).toBeGreaterThan(0);
    expect(requests.filter((r) => r.startsWith('/api/v1/superadmin/'))).toEqual([]);
    const fuera = await page.request.get(apiUrl + '/api/v1/superadmin/organizations');
    expect(fuera.status()).toBe(403);
  } finally {
    await cerrar();
    await restablecerLimitado(global);
  }
});

test('Beta permite guardar un permiso local sin mostrar módulos apagados globalmente', async ({ browser, apiComo }) => {
  const global = await apiComo('superadmin');
  const sesion = await global.exigir<{ organization: { id: string } }>('GET', '/api/v1/session');
  await global.exigir('PUT', '/api/v1/superadmin/feature-flags/reports', {
    organizationId: null,
    userId: null,
    isEnabled: false,
  });
  await prepararAdministradorLocal(global, await apiComo('limitado'), [
    ...permisosPorDefectoDelLimitado,
    'administracion.organizacion.gestionar',
  ]);
  const { page, cerrar } = await paginaComo(browser, 'limitado');
  try {
    await page.setViewportSize({ width: 1372, height: 737 });
    await ir(page, 'admin?tab=roles');
    const beta = page.getByRole('row').filter({ hasText: 'Beta' }).first();
    await beta.getByRole('button', { name: 'Editar', exact: true }).click();
    const editor = page.locator('app-role-sheet');
    await expect(editor.getByText('Solo puedes editar los permisos locales de este rol.')).toBeVisible();
    await expect(editor.getByRole('textbox').first()).toHaveAttribute('readonly', '');
    await expect(editor.getByRole('textbox').nth(1)).toBeEditable();
    await expect(editor.locator('[data-modulo-permisos="movimientos"]')).toBeVisible();
    const lista = editor.locator('[data-slot="editor-rol-permisos"]');
    const medidas = () =>
      lista.evaluate((e) => ({
        alto: e.clientHeight,
        ancho: e.clientWidth,
        contenido: e.scrollHeight,
        anchoContenido: e.scrollWidth,
        columnas: getComputedStyle(e.querySelector('app-permission-sections > div')!).gridTemplateColumns,
      }));
    const excedente = async () => {
      const m = await medidas();
      return Math.max(m.contenido - m.alto, m.anchoContenido - m.ancho);
    };
    const columnas = async () => (await medidas()).columnas.trim().split(/\s+/).length;
    await expect.poll(columnas).toBe(2);
    console.log('Editor a 1372', await medidas());
    await expect.poll(excedente).toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 2560, height: 737 });
    await page.reload();
    await beta.getByRole('button', { name: 'Editar', exact: true }).click();
    await expect(editor.locator('[data-modulo-permisos="movimientos"]')).toBeVisible();
    await expect.poll(columnas).toBe(2);
    console.log('Editor a 2560', await medidas());
    await expect.poll(excedente).toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 1372, height: 737 });
    await page.reload();
    await beta.getByRole('button', { name: 'Editar', exact: true }).click();
    const grupo = editor.locator('[data-modulo-permisos="movimientos"]');
    await expect(grupo).toBeVisible();
    await expect(editor.locator('[data-modulo-permisos="reportes"]')).toHaveCount(0);
    const acceso = grupo.locator('[data-slot="acceso-modulo"]');
    const disparador = grupo.locator('[data-slot="plegar-permisos"]');
    const ventana = page.locator('[data-slot="permisos-modulo-superpuesto"][data-modulo="movimientos"]');
    await disparador.click();
    await expect(ventana).toBeVisible();
    const medirPopup = async () => {
      await ventana.evaluate(async (e) => {
        await Promise.allSettled(e.getAnimations().map((a) => a.finished));
      });
      return ventana.boundingBox();
    };
    const desdeTitulo = await medirPopup();
    const codigosPrevios = await ventana
      .locator('[data-permiso]')
      .evaluateAll((nodos) =>
        nodos.filter((n) => n.querySelector('[aria-checked="true"]')).map((n) => n.getAttribute('data-permiso')),
      );
    await page.keyboard.press('Escape');
    await expect(ventana).toBeHidden();
    if (codigosPrevios.length) await acceso.click();
    await expect(acceso).toHaveAttribute('data-has-access', 'false');
    await acceso.click();
    await expect(ventana).toBeVisible();
    const desdeCheck = await medirPopup();
    expect(desdeCheck).not.toBeNull();
    expect(desdeTitulo).not.toBeNull();
    expect(Math.abs(desdeCheck!.x - desdeTitulo!.x)).toBeLessThanOrEqual(4);
    expect(Math.abs(desdeCheck!.y - desdeTitulo!.y)).toBeLessThanOrEqual(4);
    await expect(acceso).toHaveAttribute('data-has-access', 'false');
    await expect(ventana.locator('[role="checkbox"][aria-checked="true"]')).toHaveCount(0);
    const disponible = await ventana
      .locator('[data-permiso]')
      .evaluateAll((nodos) => nodos.map((n) => n.getAttribute('data-permiso')));
    const codigo = disponible.find((c) => !codigosPrevios.includes(c)) ?? disponible[0]!;
    await ventana
      .locator('[data-permiso="' + codigo + '"]')
      .getByRole('checkbox')
      .click();
    await expect(ventana.locator('[role="checkbox"][aria-checked="true"]')).toHaveCount(1);
    await expect(acceso).toHaveAttribute('data-has-access', 'true');
    await page.keyboard.press('Escape');
    const respuesta = page.waitForResponse(
      (r) => r.request().method() === 'PUT' && r.url().includes('/organization/administration/roles/'),
    );
    await editor.getByRole('button', { name: 'Guardar rol', exact: true }).click();
    const guardado = await respuesta;
    expect(guardado.ok()).toBe(true);
    await expect(editor.getByRole('status')).toHaveText('Rol guardado.');
    await page.reload();
    await page
      .getByRole('row')
      .filter({ hasText: 'Beta' })
      .first()
      .getByRole('button', { name: 'Editar', exact: true })
      .click();
    await editor.locator('[data-modulo-permisos="movimientos"] [data-slot="plegar-permisos"]').click();
    const seleccionados = ventana.locator('[role="checkbox"][aria-checked="true"]');
    await expect(seleccionados).toHaveCount(1);
    await expect(ventana.locator('[data-permiso="' + codigo + '"]').getByRole('checkbox')).toHaveAttribute(
      'aria-checked',
      'true',
    );
  } finally {
    await cerrar();
    await restablecerLimitado(global);
    await global.exigir('PUT', '/api/v1/superadmin/feature-flags/reports', {
      organizationId: null,
      userId: null,
      isEnabled: true,
    });
  }
});

test('El rol propio es visible sin edición y otro administrador local es editable', async ({ browser, apiComo }) => {
  const global = await apiComo('superadmin');
  await prepararAdministradorLocal(global, await apiComo('limitado'), [
    ...permisosPorDefectoDelLimitado,
    'administracion.organizacion.gestionar',
  ]);
  const session = await global.exigir<{ organization: { id: string } }>('GET', '/api/v1/session');
  const organizationId = session.organization.id;
  const nombre = 'A E2E otro administrador ' + identificadorDeCorrida;
  await global.exigir('POST', '/api/v1/superadmin/roles', {
    name: nombre,
    description: 'Descripción inicial',
    organizationId,
    capabilities: [],
    permissions: ['administracion.organizacion.gestionar', 'movimientos.ver', 'calendario.ver'],
  });
  const { page, cerrar } = await paginaComo(browser, 'limitado');
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await ir(page, 'admin?tab=roles');
    const propio = page.getByRole('row').filter({ hasText: 'E2E limitado' });
    await expect(page.getByRole('row').filter({ hasText: nombre })).toBeVisible();
    await expect(async () => {
      if (!(await propio.isVisible())) await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
      await expect(propio).toBeVisible({ timeout: 2_000 });
    }).toPass();
    await expect(propio.getByRole('button', { name: 'Editar', exact: true })).toHaveCount(0);
    const lista = await (await page.request.get(apiUrl + '/api/v1/organization/administration/roles')).json();
    const rolPropio = lista.items.find((rol: { name: string }) => rol.name === 'E2E limitado');
    expect(rolPropio.editable).toBe(false);
    const intento = await escribirComo(page, 'PUT', '/api/v1/organization/administration/roles/' + rolPropio.id, {
      name: rolPropio.name,
      description: 'No permitido',
      capabilities: [],
      permissions: [],
    });
    expect(intento.estado).toBe(403);
    await page.reload();
    await page
      .getByRole('row')
      .filter({ hasText: nombre })
      .getByRole('button', { name: 'Editar', exact: true })
      .click();
    const editor = page.locator('app-role-sheet');
    const [campoNombre, campoDescripcion] = [editor.getByRole('textbox').first(), editor.getByRole('textbox').nth(1)];
    await expect(campoNombre).toBeEditable();
    await expect(campoDescripcion).toBeEditable();
    await campoNombre.fill(nombre + ' editado');
    await campoDescripcion.fill('Descripción actualizada');
    const movimientos = editor.locator('[data-modulo-permisos="movimientos"] [data-slot="acceso-modulo"]');
    await expect(movimientos).toHaveAttribute('data-has-access', 'true');
    await movimientos.click();
    await editor.getByRole('button', { name: 'Guardar rol', exact: true }).click();
    await expect(editor.getByRole('status')).toHaveText('Rol guardado.');
    await page.reload();
    await page
      .getByRole('row')
      .filter({ hasText: nombre + ' editado' })
      .getByRole('button', { name: 'Editar', exact: true })
      .click();
    await expect(campoDescripcion).toHaveValue('Descripción actualizada');
    await expect(movimientos).toHaveAttribute('data-has-access', 'false');
  } finally {
    await cerrar();
    await restablecerLimitado(global);
  }
});

for (const [accion, seccion] of [
  ['invitaciones', 'invitations'],
  ['banderas', 'flags'],
  ['auditoria', 'audit'],
] as const) {
  test(`delegación exclusiva de ${accion} en organización activa`, async ({ browser, apiComo }) => {
    const global = await apiComo('superadmin');
    const limitado = await apiComo('limitado');
    const sesion = await global.exigir<{ organization: { id: string } }>('GET', '/api/v1/session');
    const organizationId = sesion.organization.id;
    const codigo = `administracion.roles.delegar.${accion}`;
    await configurarLimitado(global);
    await delegarGestionLocal(global, [codigo]);
    await expect
      .poll(async () => (await limitado.exigir<{ permissions: string[] }>('GET', '/api/v1/session')).permissions)
      .toContain(codigo);
    const { page, cerrar } = await paginaComo(browser, 'limitado');
    try {
      const requests: string[] = [];
      page.on('request', (r) => requests.push(new URL(r.url()).pathname));
      await page.setViewportSize({ width: 1440, height: 900 });
      await ir(page, 'admin?tab=roles');
      const tabs = page.locator('[data-slot=riel-de-admin] [data-seccion]');
      await expect(tabs).toHaveCount(1);
      await expect(tabs.first()).toHaveAttribute('data-seccion', seccion);
      await expect(tabs.first()).toHaveAttribute('aria-current', 'page');
      const prefijo = '/api/v1/organization/administration/';
      if (accion === 'invitaciones') {
        const name = 'E2E rol invitación ' + identificadorDeCorrida;
        const rol = await global.exigir<{ id: string }>('POST', '/api/v1/superadmin/roles', {
          organizationId,
          name,
          capabilities: [],
          permissions: ['dashboard.ver'],
        });
        // Recargar el panel para consultar el nuevo catálogo de invitaciones permitido.
        await page.reload();
        const panel = page.locator('[data-slot=admin-invitations]');
        const email = `delegado-${identificadorDeCorrida}@example.test`;
        await panel.locator('input[name=email]').fill(email);
        const submit = panel.getByRole('button', { name: 'Invitar', exact: true });
        await expect(submit).toBeDisabled();
        await panel.getByRole('combobox').click();
        await page.getByRole('option', { name, exact: true }).click();
        await expect(submit).toBeEnabled();
        const resp = page.waitForResponse(
          (r) => r.url().endsWith(prefijo + 'invitations') && r.request().method() === 'POST',
        );
        await submit.click();
        expect((await resp).status()).toBe(201);
        await expect(panel.getByRole('status')).toContainText(email);
        const roles = await limitado.exigir<{ id: string; name: string }[]>('GET', prefijo + 'invitations/roles');
        expect(roles).toContainEqual({ id: rol.id, name });
        expect(roles.some((r) => r.name === nombreDelRolLimitado)).toBe(false);
      } else if (accion === 'banderas') {
        await expect(page.getByRole('table', { name: 'Funcionalidades' })).toBeVisible();
        const flags = await limitado.exigir<{ key: string; organizationId: string }[]>(
          'GET',
          prefijo + 'feature-flags',
        );
        expect(flags.length).toBeGreaterThan(0);
        expect(flags.every((f) => f.organizationId === organizationId && f.key !== 'offline.sync')).toBe(true);
      } else {
        await expect(page.locator('app-admin-audit-tab')).toBeVisible();
        const audit = await limitado.exigir<{ items: { organizationId: string }[] }>('GET', prefijo + 'audit');
        expect(audit.items.every((e) => e.organizationId === organizationId)).toBe(true);
      }
      expect(requests.some((r) => r.startsWith('/api/v1/superadmin/'))).toBe(false);
      for (const ruta of ['users', 'roles', 'errors'])
        expect((await limitado.llamar('GET', prefijo + ruta)).estado).toBe(403);
    } finally {
      await cerrar();
      await restablecerLimitado(global);
    }
  });
}
