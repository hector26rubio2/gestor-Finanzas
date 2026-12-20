import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

interface Membresia {
  organizationId: string;
  status: string;
  roles: { id: string; name: string }[];
}
interface Usuario {
  id: string;
  email: string;
  displayName: string;
  memberships: Membresia[];
}

test('Usuarios Ultrawide separa el rol actual, cancela sin escrituras y confirma un traslado atómico', async ({
  page,
  apiComo,
  vigilancia,
}) => {
  const isLocal = (url: string | undefined) => {
    if (!url) return false;
    const parsed = URL.parse(url);
    return parsed?.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
  };
  test.skip(
    !/^finanzas_e2e_[a-z0-9_]+$/i.test(process.env.E2E_DB_NAME ?? '') ||
      !isLocal(process.env.API_BASE_URL) ||
      !isLocal(process.env.E2E_BASE_URL),
    'Este caso de escritura requiere API/web locales y una base E2E descartable explícita.',
  );
  const api = await apiComo('superadmin');
  const listar = (search: string) =>
    api.exigir<{ items: Usuario[] }>(
      'GET',
      '/api/v1/superadmin/users?page=1&size=25&search=' + encodeURIComponent(search),
    );
  const usuario = (await listar('e2e-limitado')).items.find((item) => item.displayName === 'Limitado E2E')!;
  const origen = usuario.memberships.find((m) => m.status === 'Active')!;
  const rolOriginal = origen.roles[0];
  const nombreDestino = 'Destino E2E independiente';
  const destino = await api.exigir<{ id: string }>('POST', '/api/v1/superadmin/organizations', {
    name: nombreDestino,
    baseCurrency: 'COP',
  });
  const crearRol = (name: string, organizationId = destino.id) =>
    api.exigir<{ id: string }>('POST', '/api/v1/superadmin/roles', {
      organizationId,
      name,
      description: 'Rol sintético para verificar el traslado',
      capabilities: [],
      permissions: ['movimientos.ver'],
    });
  const nombreRolNuevo = 'Rol destino de prueba';
  const rolNuevo = await crearRol(nombreRolNuevo);
  const nombreRolOrigenAlterno = 'Rol origen alterno E2E';
  await crearRol(nombreRolOrigenAlterno, origen.organizationId);
  const inactivo = await crearRol('Rol destino archivado');
  await api.exigir('PUT', '/api/v1/superadmin/roles/' + inactivo.id + '/active', { isActive: false });

  const rutaDeTraslado = '/api/v1/superadmin/users/' + usuario.id + '/organization';
  const invalido = await api.llamar('PUT', rutaDeTraslado, {
    organizationId: destino.id,
    roleId: rolOriginal.id,
  });
  expect(invalido.estado).toBeGreaterThanOrEqual(400);
  expect(invalido.estado).toBeLessThan(500);
  expect((await listar(usuario.email)).items[0].memberships.find((m) => m.status === 'Active')?.organizationId).toBe(
    origen.organizationId,
  );

  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'admin?tab=users');
  const marca = vigilancia.marca();
  const consola = page.locator('[data-slot="consola-ultra-de-usuarios"]');
  const gestionar = consola.getByRole('button', { name: 'Gestionar: ' + usuario.displayName });
  await gestionar.click();
  const detalle = consola.locator('[data-slot="detalle-de-usuario"]');
  const rol = detalle.getByRole('tab', { name: 'Rol asignado' });
  const organizacion = detalle.getByRole('tab', { name: 'Organización', exact: true });
  const rolActual = detalle.locator('[data-slot="rol-de-organizacion-actual"]');
  const rolesActuales = detalle.getByRole('radiogroup', { name: 'Rol asignado' });
  const radioActual = rolesActuales.getByRole('radio', { name: new RegExp(rolOriginal.name, 'i') });
  await rol.click();
  await expect(rolActual).toContainText(rolOriginal.name);
  await expect(radioActual).toHaveAttribute('aria-checked', 'true');
  await expect(rolesActuales.getByRole('radio', { name: new RegExp(nombreRolNuevo) })).toHaveCount(0);
  await expect(radioActual).toBeEnabled();

  const saveBar = page.locator('app-admin-save-bar');
  await rolesActuales.getByRole('radio', { name: new RegExp(nombreRolOrigenAlterno) }).click();
  await expect(rolActual).toContainText(nombreRolOrigenAlterno);
  await organizacion.click();
  await expect(detalle.getByRole('combobox', { name: /^Organización:/ })).toBeDisabled();
  await saveBar.getByRole('button', { name: 'Descartar', exact: true }).click();

  const panelDestino = detalle.locator('[data-slot="roles-de-organizacion-destino"]');
  const selectorRolDestino = panelDestino.getByRole('combobox', { name: /^Elige un rol de destino:/ });
  const prepararTraslado = async () => {
    await detalle.getByRole('combobox', { name: /^Organización:/ }).click();
    await page.getByRole('option', { name: nombreDestino, exact: true }).click();
    await expect(gestionar).toBeVisible();
    await expect(selectorRolDestino).toBeVisible();
    const aviso = panelDestino.locator('[data-slot="alcance-del-traslado"]');
    await expect(aviso).toHaveText(
      'Este traslado cambia el acceso y el rol. Los datos financieros permanecen en la organización de origen.',
    );
    await expect(aviso).toBeInViewport({ ratio: 1 });
    await expect(panelDestino.locator('[data-slot="cancelar-traslado"]')).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await selectorRolDestino.click();
    const opciones = page.getByRole('listbox');
    await expect(opciones.getByRole('option', { name: rolOriginal.name, exact: true })).toHaveCount(0);
    await expect(opciones.getByRole('option', { name: nombreRolOrigenAlterno, exact: true })).toHaveCount(0);
    await expect(opciones.getByRole('option', { name: 'Rol destino archivado', exact: true })).toHaveCount(0);
    await opciones.getByRole('option', { name: nombreRolNuevo, exact: true }).click();
    await expect(selectorRolDestino).toHaveAttribute('aria-label', 'Elige un rol de destino: ' + nombreRolNuevo);
    await expect(page.getByRole('listbox')).toHaveCount(0);
  };
  const esperarOrigenIntacto = async () => {
    const activo = (await listar(usuario.email)).items[0].memberships.find((m) => m.status === 'Active');
    expect(activo?.organizationId).toBe(origen.organizationId);
    expect(activo?.roles.map((r) => r.id)).toEqual(origen.roles.map((r) => r.id));
    expect(vigilancia.escriturasDesde(marca).filter((w) => w.ruta.includes('/superadmin/users/'))).toEqual([]);
  };
  await prepararTraslado();
  await esperarOrigenIntacto();
  await panelDestino.locator('[data-slot="cancelar-traslado"]').click();
  await expect(panelDestino).toHaveCount(0);
  await expect(saveBar.getByRole('button', { name: /^Guardar/ })).toHaveCount(0);
  await esperarOrigenIntacto();
  await prepararTraslado();
  await test
    .info()
    .attach('Organización y rol de destino', { body: await page.screenshot(), contentType: 'image/png' });

  await rol.click();
  await expect(rolActual).toContainText(rolOriginal.name);
  await expect(radioActual).toBeDisabled();
  await expect(rolesActuales.getByRole('radio', { name: new RegExp(nombreRolNuevo) })).toHaveCount(0);
  await esperarOrigenIntacto();
  const respuesta = page.waitForResponse(
    (response) => response.request().method() === 'PUT' && new URL(response.url()).pathname === rutaDeTraslado,
  );
  await saveBar.getByRole('button', { name: /^Guardar/ }).click();
  expect((await respuesta).status()).toBe(204);
  await expect
    .poll(() => vigilancia.escriturasDesde(marca).filter((w) => w.ruta.includes('/superadmin/users/')))
    .toEqual([{ metodo: 'PUT', ruta: rutaDeTraslado, estado: 204 }]);
  const membresias = (await listar(usuario.email)).items[0].memberships;
  expect(membresias.filter((m) => m.status === 'Active').map((m) => m.organizationId)).toEqual([destino.id]);
  expect(membresias.find((m) => m.status === 'Active')?.roles.map((role) => role.id)).toEqual([rolNuevo.id]);
});
