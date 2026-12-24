import { expect, test, type Locator, type Page } from '../support/fixtures';
import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { apiComo } from '../support/roles';

const SEGMENTOS: Readonly<Record<string, string>> = { users: 'Usuarios', roles: 'Roles' };
const destinoNombre = `Móvil QA USD ${identificadorDeCorrida}`;
let destinoId: string;
let sesionOriginal: string;

async function elegirTactil(page: Page, trigger: Locator, etiqueta: string | RegExp) {
  await trigger.tap();
  const opcion = page.locator('hlm-select-content:visible [role=option]:visible').filter({ hasText: etiqueta });
  await expect(opcion).toHaveCount(1);
  await opcion.tap();
  await expect(opcion).toBeHidden();
}

test.beforeAll(async () => {
  const api = await apiComo('superadmin');
  const sesion = await api.exigir('GET', '/api/v1/session');
  sesionOriginal = sesion.organization.id;
  const destino = await api.exigir<{ id: string }>('POST', '/api/v1/superadmin/organizations', {
    name: destinoNombre,
    baseCurrency: 'USD',
  });
  destinoId = destino.id;
  await api.exigir('POST', '/api/v1/superadmin/roles', {
    organizationId: destinoId,
    name: 'Rol del destino móvil',
    description: 'Rol sintético de prueba',
    capabilities: [],
    permissions: ['movimientos.ver'],
  });
});

for (const width of [320, 390, 430]) {
  test.describe(`Administración móvil ${width}`, () => {
    test.use({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });

    test('mantiene organización gestionada y permite usar filtros sin cambiar la sesión', async ({
      page,
      vigilancia,
    }) => {
      const vista = page.locator('app-admin-movil');
      const selector = vista.locator('app-selector-de-organizacion [data-slot=select-trigger]');
      const ir = async (tab: string) => {
        await page.goto(`/admin${tab ? `?tab=${tab}` : ''}`, { waitUntil: 'domcontentloaded' });
        await expect(selector).toBeEnabled();
        await expect(selector).not.toContainText('Seleccionar');
        await expect(selector).toHaveCount(1);
        expect((await selector.boundingBox())?.height).toBeGreaterThanOrEqual(44);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      };
      const cambiarOrganizacion = async () => {
        await elegirTactil(page, selector, destinoNombre);
        await expect(selector).toContainText(destinoNombre);
      };
      const filtro = vista.locator('[data-slot=abrir-filtros]:visible');
      const hoja = page.locator('[data-slot=hoja-contenido]:visible');
      const abrirFiltros = async () => {
        await filtro.tap();
        await expect(hoja).toBeVisible();
      };
      const cerrarFiltros = async () => {
        await hoja.getByRole('button', { name: 'Listo', exact: true }).tap();
        await expect(hoja).toBeHidden();
        await expect(filtro.locator('[data-slot=contador-filtros]')).toHaveText('1');
      };

      await ir('');
      for (const tab of ['summary', 'users', 'roles', 'organizations', 'flags', 'audit', 'errors']) {
        await ir('');
        await vista.locator(`[data-seccion=${tab}]`).tap();
        const segmento = SEGMENTOS[tab];
        if (segmento)
          await expect(
            vista.locator('[data-slot=segmentos-de-admin]').getByRole('tab', { name: segmento, exact: true }),
          ).toHaveAttribute('aria-selected', 'true');
        else await expect(vista.locator('[data-slot=cabecera-de-seccion]')).toBeVisible();
        await expect(selector).toHaveCount(1);
      }

      await ir('users');
      await cambiarOrganizacion();
      await expect
        .poll(() => vigilancia.lecturas.some((r) => r.includes('/superadmin/users?') && r.includes(destinoId)))
        .toBe(true);
      await abrirFiltros();
      await hoja.getByRole('button', { name: 'Desactivados', exact: true }).tap();
      await cerrarFiltros();

      await ir('roles');
      await cambiarOrganizacion();
      const rol = vista.locator('app-admin-lista-movil').getByRole('button', { name: /Rol del destino móvil/ });
      await expect(rol).toBeVisible();
      await rol.tap();
      await expect(page.locator('[data-slot=hoja-contenido]:visible, [data-slot=sheet-content]:visible')).toBeVisible();
      await page.keyboard.press('Escape');

      await ir('organizations');
      const buscar = vista.getByRole('textbox', { name: 'Buscar organización' });
      await buscar.fill(destinoNombre);
      await expect(vista.locator('app-admin-lista-movil [data-slot=lista-movil] li')).toHaveCount(1);
      await buscar.fill('');
      await abrirFiltros();
      await elegirTactil(page, hoja.locator('[data-slot=select-trigger]'), 'USD');
      await cerrarFiltros();
      await expect(vista.locator('app-admin-lista-movil [data-slot=lista-movil]')).toContainText(destinoNombre);

      await ir('flags');
      await cambiarOrganizacion();
      await abrirFiltros();
      await elegirTactil(page, hoja.locator('[data-slot=select-trigger]'), 'Bloqueadas globalmente');
      await cerrarFiltros();

      await ir('audit');
      await cambiarOrganizacion();
      await abrirFiltros();
      const acciones = hoja.locator('[data-slot=select-trigger]').first();
      await acciones.tap();
      const opciones = page.locator('hlm-select-content:visible [role=option]:visible');
      await opciones.nth(1).tap();
      await cerrarFiltros();

      await ir('errors');
      await abrirFiltros();
      const filtroAplicado = page.waitForResponse((respuesta) => {
        const url = new URL(respuesta.url());
        return (
          url.pathname === '/api/v1/superadmin/errors' &&
          url.searchParams.get('status') === 'open' &&
          respuesta.request().method() === 'GET' &&
          respuesta.status() === 200
        );
      });
      await elegirTactil(page, hoja.locator('[data-slot=select-trigger]'), 'Nuevos');
      await cerrarFiltros();
      await filtroAplicado;
      expect(vigilancia.lecturas.some((r) => r.includes('status=open'))).toBe(true);

      const respuestaSesion = await page.request.get(`${apiUrl}/api/v1/session`);
      expect(respuestaSesion.ok()).toBe(true);
      expect((await respuestaSesion.json()).organization.id).toBe(sesionOriginal);
      expect(vigilancia.escrituras.filter((e) => !e.ruta.startsWith('/api/v1/auth/'))).toEqual([]);
    });
  });
}
