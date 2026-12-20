import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';
import { apiUrl, webUrl } from '../support/entorno';

test('Roles conserva casillas persistidas al plegar, reabrir y recargar', async ({ page, apiComo, vigilancia }) => {
  test.skip(!/^finanzas_e2e_admin_rol_\d+$/.test(process.env.E2E_DB_NAME ?? ''), 'Solo base local descartable');
  for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
  await page.setViewportSize({ width: 2560, height: 1080 });
  const api = await apiComo('superadmin');
  const sesion = await api.exigir<{ organization: { id: string } }>('GET', '/api/v1/session');
  const organizationId = sesion.organization.id;
  await api.exigir('PUT', '/api/v1/superadmin/feature-flags/import', {
    organizationId,
    userId: null,
    isEnabled: false,
  });
  const permissions = ['sesion.ver', 'dashboard.ver', 'importacion.ver'];
  const name = 'A E2E permisos guardados';
  const rol = await api.exigir<{ id: string }>('POST', '/api/v1/superadmin/roles', {
    organizationId,
    name,
    description: 'Rol ficticio para verificar el editor',
    capabilities: [],
    permissions,
  });
  const marca = vigilancia.marca();
  const fila = page.getByRole('row').filter({ hasText: name });
  const editor = page.getByRole('button', { name: 'Cancelar', exact: true });
  const borrador = page.locator('app-role-sheet');
  await ir(page, 'admin?tab=roles');
  await expect(borrador).toHaveCount(0);
  for (const cierre of ['x', 'escape', 'cancelar', 'recargar']) {
    if (cierre === 'recargar') await page.reload();
    await fila.getByRole('button', { name: /Editar/i }).click();
    await expect(editor).toBeVisible();
    await expect(borrador).toHaveCount(1);
    await expect(borrador.locator('[data-slot="editor-rol-en-linea"]')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const dashboard = page.locator('[data-modulo-permisos="dashboard"]');
    const disparador = dashboard.locator('[data-slot="plegar-permisos"]');
    const ventana = page.locator('[data-slot="permisos-modulo-superpuesto"][data-modulo="dashboard"]');
    const permiso = ventana.locator('[data-permiso="dashboard.ver"]').getByRole('checkbox');
    const switchDashboard = dashboard.getByRole('switch');
    await expect(switchDashboard).toHaveAttribute('aria-checked', 'true');
    await expect(disparador).toHaveAttribute('aria-expanded', 'false');
    await disparador.press('Enter');
    await expect(permiso).toHaveAttribute('aria-checked', 'true');
    await permiso.focus();
    await page.keyboard.press('Escape');
    await expect(ventana).toBeHidden();
    await expect(disparador).toBeFocused();
    await disparador.click();
    await expect(permiso).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
    await expect(ventana).toBeHidden();

    const carga = page.locator('[data-modulo-permisos="importacion"]');
    await expect(carga.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    await expect(carga.getByText(/funcionalidad está desactivada/i)).toBeVisible();
    await carga.locator('[data-slot="plegar-permisos"]').click();
    const ventanaCarga = page.locator('[data-slot="permisos-modulo-superpuesto"][data-modulo="importacion"]');
    await expect(ventanaCarga.locator('[data-permiso="importacion.ver"]').getByRole('checkbox')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.keyboard.press('Escape');
    await expect(ventanaCarga).toBeHidden();
    await switchDashboard.click();
    await expect(switchDashboard).toHaveAttribute('aria-checked', 'false');
    await disparador.click();
    await expect(permiso).toHaveAttribute('aria-checked', 'false');
    await page.keyboard.press('Escape');
    await expect(ventana).toBeHidden();
    await switchDashboard.click();
    await disparador.click();
    await expect(permiso).toHaveAttribute('aria-checked', 'true');
    await permiso.click();
    await expect(permiso).toHaveAttribute('aria-checked', 'false');
    await page.keyboard.press('Escape');
    await expect(ventana).toBeHidden();
    await disparador.click();
    await expect(permiso).toHaveAttribute('aria-checked', 'false');
    await page.keyboard.press('Escape');
    await expect(ventana).toBeHidden();
    if (cierre === 'x') {
      await borrador.getByRole('button', { name: 'Cerrar', exact: true }).click();
    } else if (cierre === 'escape') {
      await page.keyboard.press('Escape');
    } else {
      await editor.click();
    }
    await expect(editor).toBeHidden();
    await expect(borrador).toHaveCount(0);
  }
  await fila.getByRole('button', { name: /Editar/i }).click();
  const inline = borrador.locator('[data-slot="editor-rol-en-linea"]');
  await expect(inline).toBeVisible();
  await page.setViewportSize({ width: 3440, height: 760 });
  const scroll = inline.locator('[data-slot="editor-rol-permisos"]');
  const medir = () =>
    scroll.evaluate((lista) => {
      const panel = lista.closest('[data-slot="editor-rol-en-linea"]')!;
      return {
        alto: lista.clientHeight,
        desplazamiento: lista.scrollTop,
        bandas: ['header', 'input', 'textarea', 'footer'].map(
          (selector) => panel.querySelector(selector)!.getBoundingClientRect().top,
        ),
        modulos: [...lista.querySelectorAll('[data-modulo-permisos]')].map((e) => e.getBoundingClientRect().top),
      };
    });
  const masPermisos = await scroll
    .locator('[data-slot="plegar-permisos"]')
    .evaluateAll(
      (botones) =>
        botones
          .map((boton, i) => ({ i, n: Number(boton.textContent?.match(/de\s+(\d+)\s+permisos/i)?.[1] ?? 0) }))
          .sort((a, b) => b.n - a.n)[0].i,
    );
  const grande = scroll.locator('[data-slot="plegar-permisos"]').nth(masPermisos);
  await grande.scrollIntoViewIfNeeded();
  const antes = await medir();
  expect(antes.alto).toBeGreaterThan(32);
  await grande.click();
  const popup = page.locator('[data-slot="permisos-modulo-superpuesto"]');
  await expect(popup).toBeVisible();
  const limites = await popup.boundingBox();
  expect(limites).not.toBeNull();
  expect(limites!.y).toBeGreaterThanOrEqual(0);
  expect(limites!.y + limites!.height).toBeLessThanOrEqual(760);
  const overflow = await popup.locator('[data-slot="permisos-modulo-scroll"]').evaluate((lista) => {
    lista.scrollTop = 80;
    return {
      overflow: getComputedStyle(lista).overflowY,
      desplazamiento: lista.scrollTop,
      contenido: lista.scrollHeight,
      alto: lista.clientHeight,
    };
  });
  expect(overflow.overflow).toBe('auto');
  if (overflow.contenido > overflow.alto) expect(overflow.desplazamiento).toBeGreaterThan(0);
  expect(await medir()).toEqual(antes);
  await page.keyboard.press('Escape');
  await expect(popup).toBeHidden();
  await editor.click();
  await page.setViewportSize({ width: 1920, height: 1080 });
  await fila.getByRole('button', { name: /Editar/i }).click();
  const dialogo = page.getByRole('dialog');
  await expect(dialogo.getByRole('heading', { name: 'Editar rol', exact: true })).toBeVisible();
  await expect(inline).toHaveCount(0);
  await expect(dialogo.locator('[data-modulo-permisos="dashboard"]').getByRole('switch')).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await dialogo.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(dialogo).toHaveCount(0);
  await page.setViewportSize({ width: 820, height: 1080 });
  await fila.getByRole('button', { name: /Editar/i }).click();
  await expect(dialogo.getByRole('heading', { name: 'Editar rol', exact: true })).toBeVisible();
  await dialogo.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(dialogo).toHaveCount(0);
  await page.setViewportSize({ width: 2560, height: 1080 });
  const catalogo = page.locator('app-admin-permission-catalog');
  await catalogo.locator('[data-slot="abrir-catalogo"]').click();
  await catalogo.getByRole('searchbox').fill('dashboard.ver');
  const resultado = catalogo.locator('[data-slot="catalogo-fila"]');
  await expect(resultado).toHaveCount(1);
  await resultado.click();
  const traduccion = dialogo.locator('[data-slot="editor-texto-capacidad"]');
  await expect(traduccion.locator('textarea')).toBeVisible();
  await expect(traduccion.locator('[data-slot="texto-capacidad-actual"]')).not.toBeEmpty();
  await expect(dialogo.getByText(/No cambia lo que permite/i)).toBeVisible();
  await expect(dialogo.getByRole('checkbox')).toHaveCount(0);
  await dialogo.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(dialogo).toHaveCount(0);
  expect(vigilancia.exitosasDesde(marca, /^(POST|PUT|PATCH|DELETE) .*\/roles\b/)).toEqual([]);
  const guardados = await api.exigir<{ items: { id: string; permissions: string[] }[] }>(
    'GET',
    `/api/v1/superadmin/roles?page=1&size=100&organizationId=${organizationId}`,
  );
  expect(
    guardados.items
      .find((x) => x.id === rol.id)
      ?.permissions.slice()
      .sort(),
  ).toEqual(permissions.slice().sort());
});
