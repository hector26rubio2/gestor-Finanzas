import { expect, test } from '../support/fixtures';
import { apiUrl } from '../support/entorno';
import { ir } from '../support/ui';

test('Catálogo de permisos en Escritorio y Ultrawide usa el panel completo y no ensancha los roles', async ({
  page,
  apiComo,
}) => {
  test.skip(
    !/^finanzas_e2e_catalogo_roles_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
      new URL(apiUrl).hostname !== 'localhost',
    'Solo base de prueba local',
  );
  const api = await apiComo('superadmin');
  const sesion = await api.exigir<{ organization: { id: string } }>('GET', '/api/v1/session');
  const nombre = 'A - Solo revisor local';
  const descripcion =
    'Descripción ficticia extensa de un rol de solo revisión que debe verse completa en el tooltip y nunca ensanchar la tabla en el ancho de escritorio.';
  await api.exigir('POST', '/api/v1/superadmin/roles', {
    organizationId: sesion.organization.id,
    name: nombre,
    description: descripcion,
    capabilities: [],
    permissions: ['sesion.ver'],
  });
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 2560, height: 1080 },
  ]) {
    await page.setViewportSize(viewport);
    await ir(page, 'admin?tab=roles');
    const fila = page.getByRole('row').filter({ hasText: nombre });
    const texto = fila.locator('[data-slot=descripcion-de-rol]');
    await expect(texto).toBeVisible();
    await expect.poll(() => texto.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(0);
    await texto.focus();
    await expect(page.getByRole('tooltip').filter({ hasText: descripcion })).toBeVisible();
    await page.keyboard.press('Escape');
    const catalogo = page.locator('app-admin-permission-catalog');
    const boton = catalogo.locator('[data-slot=abrir-catalogo]');
    await boton.click();
    const buscar = catalogo.getByRole('searchbox');
    const lista = catalogo.locator('[data-slot=catalogo-permisos-scroll]');
    await expect(buscar).toBeVisible();
    await expect(boton).toHaveAttribute('aria-expanded', 'true');
    const [caja, ocultar] = await Promise.all([buscar.boundingBox(), boton.boundingBox()]);
    expect(Math.abs(caja!.y - ocultar!.y)).toBeLessThan(4);
    expect(caja!.x + caja!.width).toBeLessThan(ocultar!.x);
    expect(await lista.evaluate((el) => el.clientHeight)).toBeGreaterThan(160);
    expect(
      await lista
        .locator('[data-slot=catalogo-seccion]')
        .evaluateAll((els) => new Set(els.map((el) => Math.round(el.getBoundingClientRect().left))).size),
    ).toBe(1);
    await buscar.fill('importacion.archivos.crear');
    const resultado = lista.locator('[data-slot=catalogo-fila]');
    await expect(resultado).toHaveCount(1);
    await expect(resultado).toBeInViewport();
    await resultado.click();
    const editor = page.getByRole('dialog');
    await expect(editor.locator('textarea')).toBeVisible();
    await editor.locator('textarea').fill('Borrador ficticio no guardado');
    await editor.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(editor).toHaveCount(0);
    await expect(resultado).not.toContainText('Borrador ficticio no guardado');
    await boton.click();
    await expect(buscar).toHaveCount(0);
    await expect(page.locator('[data-slot=revision-de-rol]')).toBeVisible();
  }
});
