import { apiUrl, webUrl } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

// Este fixture visual intercepta solo la lista de miembros; el SW no debe omitir la ruta simulada.
// Las pruebas de PWA siguen utilizando el service worker real.
test.use({ serviceWorkers: 'block' });

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
]) {
  test(`Organización Tableta ${width}x${height}: 50 miembros, filtros y pestañas hermanas`, async ({
    page,
    apiComo,
    vigilancia,
  }) => {
    test.skip(
      !/^finanzas_e2e_tableta_org_[a-z0-9]+$/.test(process.env.E2E_DB_NAME ?? ''),
      'Requiere la base sintética exclusiva de Tableta.',
    );
    for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
    await page.setViewportSize({ width, height });
    const api = await apiComo('superadmin');
    const {
      items: [org],
    } = await api.exigir<{ items: { id: string; name: string }[] }>(
      'GET',
      '/api/v1/superadmin/organizations?page=1&size=25',
    );
    await page.route('**/api/v1/superadmin/organizations/' + org.id + '/members', async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      const origin = await route.request().headerValue('origin');
      await route.fulfill({
        json: Array.from({ length: 50 }, (_, index) => ({
          membershipId: 'm-ficticio-' + index,
          userId: 'u-ficticio-' + index,
          displayName: 'Miembro sintético ' + String(index + 1).padStart(2, '0'),
          email: 'persona-' + index + '@finanzas.test',
          roles: [index % 2 ? 'Beta' : 'Colaborador'],
          status: index % 3 ? 'Active' : 'Disabled',
          createdAt: new Date(Date.UTC(2030, 11, 1, 9, index)).toISOString(),
        })),
        headers: origin
          ? { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' }
          : undefined,
      });
    });

    await ir(page, 'admin?tab=organizations');
    const marca = vigilancia.marca();
    await page.getByRole('button', { name: 'Gestionar: ' + org.name, exact: true }).click();
    const hoja = page.getByTestId('gestion-organizacion-tableta');
    await expect(hoja).toBeVisible();
    await expect(hoja).toHaveAttribute('data-orientacion', width > height ? 'horizontal' : 'vertical');
    const tabs = hoja.getByRole('tablist', { name: 'Gestionar' });
    await expect(tabs.getByRole('tab')).toHaveCount(2);
    const tabMiembros = tabs.getByRole('tab', { name: 'Miembros', exact: true });
    const tabInformacion = tabs.getByRole('tab', { name: /Información/ });
    await expect(tabMiembros).toHaveAttribute('aria-selected', 'true');
    const miembros = hoja.getByRole('tabpanel', { name: 'Miembros', exact: true });
    const info = hoja.getByRole('tabpanel', { name: /Información/ });
    await expect(info).toBeHidden();

    const lista = miembros.locator('[data-slot=lista-miembros]');
    const filas = lista.locator('[data-slot=fila-miembro]');
    const buscar = miembros.getByRole('textbox', { name: 'Buscar por nombre o correo' });
    const paginador = miembros.locator('fin-pager');
    await expect(filas).toHaveCount(20);
    await expect(paginador).toContainText('50');
    expect((await hoja.boundingBox())!.width).toBeGreaterThan(width * 0.83);
    expect(await hoja.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    const posicionBuscar = (await buscar.boundingBox())!.y;
    await lista.hover();
    await page.mouse.wheel(0, 350);
    await expect.poll(() => lista.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect((await buscar.boundingBox())!.y).toBeCloseTo(posicionBuscar, 1);
    const siguiente = paginador.getByRole('button', { name: 'Siguiente' });
    await siguiente.click();
    await expect(filas).toHaveCount(20);
    await expect.poll(() => lista.evaluate((el) => el.scrollTop)).toBe(0);
    await siguiente.click();
    await expect(filas).toHaveCount(10);
    await expect(siguiente).toBeDisabled();

    await buscar.fill('persona-48@finanzas.test');
    await expect(filas).toHaveCount(1);
    await expect(filas.first()).toContainText('Miembro sintético 49');
    await expect(paginador.getByRole('button', { name: 'Anterior' })).toHaveCount(0);
    await buscar.clear();
    await expect(filas).toHaveCount(20);
    const filtros = hoja.getByTestId('filtros-miembros-tableta');
    await filtros.click();
    await page.getByRole('combobox', { name: /^Roles:/ }).click();
    await page.getByRole('option', { name: 'Beta', exact: true }).click();
    await expect(paginador).toContainText('25');
    await expect(page.getByRole('button', { name: 'Limpiar filtros', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Limpiar filtros', exact: true }).click();
    await expect(paginador).toContainText('50');
    await page.keyboard.press('Escape');

    await tabInformacion.click();
    await expect(miembros).toBeHidden();
    await expect(info).toBeVisible();
    await expect(info.getByLabel('Nombre', { exact: true })).toBeVisible();
    await info.getByRole('tab', { name: 'Roles', exact: true }).click();
    await expect(info.getByRole('button', { name: 'Administrar roles', exact: true })).toBeVisible();
    await info.getByRole('tab', { name: 'Funcionalidades', exact: true }).click();
    await expect(info.locator('[data-slot=funciones-de-organizacion]')).toBeVisible();
    await tabMiembros.click();
    await expect(miembros).toBeVisible();
    await expect(info).toBeHidden();
    await expect(buscar).toBeVisible();
    expect(vigilancia.escriturasDesde(marca)).toEqual([]);
  });
}
