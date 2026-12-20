import { expect, test } from '../support/fixtures';
import { apiUrl, identificadorDeCorrida, webUrl } from '../support/entorno';
import { generarNotificacionDeRoles } from '../support/notificaciones';
import { ir } from '../support/ui';

test('Admin exige revisar el rango y confirmar el borrado de un solo error', async ({ page, vigilancia }) => {
  test.skip(!/^finanzas_e2e_admin_limpieza_\d+$/.test(process.env.E2E_DB_NAME ?? ''), 'Solo base local descartable');
  for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
  await page.setViewportSize({ width: 2560, height: 1080 });
  await generarNotificacionDeRoles(page);
  const sesion = (await (await page.request.get(apiUrl + '/api/v1/session')).json()) as {
    user: { id: string };
    organization: { id: string };
  };
  const organizationId = sesion.organization.id;
  const base = apiUrl + '/api/v1/superadmin';
  const permisosDeBorrado = ['administracion.auditoria.eliminar', 'administracion.errores.eliminar'];
  const roles = await page.request.get(base + '/roles', { params: { organizationId, size: 100 } });
  const propietario = (
    (await roles.json()) as { items: Array<{ id: string; name: string; permissions: string[] }> }
  ).items.find((rol) => rol.name === 'Propietario')!;
  const crear = await page.request.post(base + '/roles', {
    data: {
      organizationId,
      name: 'Limpieza aislada E2E',
      description: '',
      capabilities: [],
      permissions: Array.from(new Set([...propietario.permissions, ...permisosDeBorrado])),
    },
  });
  expect(crear.status()).toBe(201);
  const limpiezaLocal = (await crear.json()) as { id: string };
  const asignar = await page.request.put(base + '/users/' + sesion.user.id + '/roles', {
    data: { organizationId, roleIds: [limpiezaLocal.id] },
  });
  expect(asignar.status(), await asignar.text()).toBe(204);
  const mensaje = 'Incidente ficticio para eliminación controlada';
  const reporte = await page.request.post(apiUrl + '/api/v1/client-errors', {
    data: { source: 'web', fingerprint: 'limpieza-' + identificadorDeCorrida, message: mensaje },
  });
  expect(reporte.status()).toBe(202);
  const error = (await reporte.json()) as { id: string };
  await ir(page, 'admin?tab=audit');

  const marca = vigilancia.marca();
  const botonAuditoria = page.getByRole('button', { name: 'Borrar registros de auditoría' });
  await expect(botonAuditoria).toBeVisible();
  await botonAuditoria.click();
  const dialogo = page.getByRole('dialog', { name: 'Borrar registros de auditoría' });
  await expect(dialogo.getByRole('button', { name: 'Confirmar borrado' })).toHaveCount(0);
  const rango = await page.evaluate(() => {
    const formatear = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    return [formatear(new Date(Date.now() - 3_600_000)), formatear(new Date(Date.now() + 300_000))];
  });
  await dialogo.getByLabel('Desde (incluido)').fill(rango[0]);
  await dialogo.getByLabel('Hasta (excluido)').fill(rango[1]);
  const preview = page.waitForResponse(
    (r) => r.url().endsWith('/audit/deletion-preview') && r.request().method() === 'POST',
  );
  await dialogo.getByRole('button', { name: 'Revisar cantidad' }).click();
  const vista = await preview;
  expect(vista.ok()).toBe(true);
  await expect(dialogo.getByRole('status')).toContainText(/[1-9]\d* registros para borrar/);
  expect(vigilancia.exitosasDesde(marca, /^POST .*\/audit\/delete$/)).toEqual([]);
  const limpieza = page.waitForResponse((r) => r.url().endsWith('/audit/delete') && r.request().method() === 'POST');
  await dialogo.getByRole('button', { name: 'Confirmar borrado' }).click();
  const eliminacion = await limpieza;
  expect(eliminacion.ok()).toBe(true);
  await expect(page.getByText(/Se borraron [1-9]\d* registros de auditor/)).toBeVisible();
  await expect(dialogo).toBeHidden();

  await page.locator('[data-seccion="errors"]').click();
  const fila = page.getByRole('row').filter({ hasText: mensaje });
  await fila.getByRole('button').first().click();
  await page.getByRole('button', { name: 'Eliminar error', exact: true }).click();
  const confirmarError = page.getByRole('alertdialog', { name: 'Eliminar error' });
  await expect(confirmarError).toContainText(mensaje);
  await confirmarError.getByRole('button', { name: 'Cancelar' }).click();
  await expect(fila).toBeVisible();

  await page.getByRole('button', { name: 'Eliminar error', exact: true }).click();
  const borrado = page.waitForResponse(
    (r) => r.request().method() === 'DELETE' && r.url().includes('/errors/' + error.id),
  );
  await confirmarError.getByRole('button', { name: 'Confirmar eliminación' }).click();
  expect((await borrado).status()).toBe(204);
  await expect(fila).toHaveCount(0);
});
