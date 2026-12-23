import { expect, test } from '../support/fixtures';
import { apiUrl } from '../support/entorno';
import { ir } from '../support/ui';

for (const viewport of [
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
]) {
  test.describe(`Administración Tableta ${viewport.width}`, () => {
    // Los mocks de directorio, auditoría y banderas necesitan interceptar cada página, también tras el arranque.
    // La caché Service Worker se verifica en sus propios perfiles, no en esta suite de navegación.
    test.use({ viewport, hasTouch: true, serviceWorkers: 'block' });
    test('Usuarios conserva el ancho y solo abre la ficha cuando se selecciona', async ({ page }) => {
      test.skip(
        !/^finanzas_e2e_admin_tableta_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
          new URL(apiUrl).hostname !== 'localhost',
        'Solo con datos sintéticos locales',
      );
      await ir(page, 'admin?tab=users');
      const vista = page.locator('[data-slot=admin-tableta]');
      const ficha = page.getByTestId('gestion-usuario-tableta');
      const tabla = vista.locator('[data-slot=tabla-de-usuarios]');
      await expect(vista).toHaveAttribute('data-slot', 'admin-tableta');
      const riel = vista.locator('[data-slot=riel-de-secciones]');
      await expect(riel).toBeVisible();
      await expect(riel.locator('[data-seccion=users]')).toHaveAttribute('aria-current', 'page');
      await expect(tabla).toBeVisible();
      await expect(ficha).toHaveCount(0);
      const accion = tabla.getByRole('button', { name: /^Gestionar:/ }).first();
      await accion.click();
      await expect(ficha).toBeVisible();
      await expect(ficha.locator('app-ficha-usuario')).toBeVisible();
      await expect(tabla).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(ficha).toHaveCount(0);
      await expect(tabla).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    });
    test('Preferencias conserva menú y título mientras solo se desplaza el contenido', async ({ page }) => {
      await ir(page, 'settings');
      const vista = page.locator('[data-slot=preferencias-tableta]');
      const menu = vista.locator('[data-slot=preferencias-tableta-secciones]');
      const panel = vista.locator('[data-slot=preferencias-contenido-desplazable]');
      const titulo = vista.locator('[data-slot=seccion-abierta] > h2');
      await expect(menu).toBeVisible();
      await expect(titulo).toBeVisible();
      const apariencia = panel.locator('app-preferencias-tableta-apariencia');
      const controles = panel.locator('[data-slot=apariencia-controles-desplazables]');
      await expect(apariencia).toBeVisible();
      await expect(apariencia.locator('fin-theme-preview')).toHaveCount(0);
      await expect(controles).toBeVisible();
      const ubicacionMenu = await menu.boundingBox();
      const controlScroll = await controles.evaluate((elemento) => {
        elemento.scrollTop = 500;
        return { mueve: elemento.scrollTop, exceso: elemento.scrollHeight - elemento.clientHeight };
      });
      if (controlScroll.exceso > 1) expect(controlScroll.mueve).toBeGreaterThan(0);
      expect(await menu.boundingBox()).toEqual(ubicacionMenu);
      const inicio = await titulo.boundingBox();
      await panel.evaluate((elemento) => (elemento.scrollTop = 500));
      expect((await titulo.boundingBox())?.y).toBe(inicio?.y);
      const flujo = await page.evaluate(() => {
        const de = document.documentElement;
        const nodos = document.querySelectorAll(
          'html, body, fin-shell, [data-slot=sidebar-wrapper], [data-slot=sidebar-wrapper] > div, #contenido-principal, app-preferences-tab, app-preferences-tableta, [data-slot=preferencias-contenido-desplazable]',
        );
        const exceso = de.scrollHeight - de.clientHeight;
        const zonaClip = (e: Element) => {
          let padre = e.parentElement;
          while (padre && padre !== document.body) {
            if (getComputedStyle(padre).overflowY !== 'visible')
              return padre.tagName + ':' + (padre.getAttribute('data-slot') ?? '');
            padre = padre.parentElement;
          }
          return '';
        };
        return {
          exceso,
          alto: innerHeight,
          nodos: Array.from(nodos, (e) => ({
            tag: e.tagName,
            slot: e.getAttribute('data-slot'),
            page: e.getAttribute('data-page'),
            alto: Math.round(e.getBoundingClientRect().height),
            scroll: e.scrollHeight,
            overflow: getComputedStyle(e).overflowY,
          })),
          escapes:
            exceso > 2
              ? Array.from(document.body.querySelectorAll('*'))
                  .filter((e) => e.getBoundingClientRect().bottom > innerHeight + 2 && !zonaClip(e))
                  .slice(0, 12)
                  .map((e) => ({
                    tag: e.tagName,
                    slot: e.getAttribute('data-slot'),
                    bottom: Math.round(e.getBoundingClientRect().bottom),
                    clase: e.getAttribute('class')?.slice(0, 100),
                  }))
              : [],
        };
      });
      expect(flujo.exceso, JSON.stringify(flujo)).toBeLessThanOrEqual(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      await apariencia.getByRole('button', { name: /Crear o editar mi tema/ }).click();
      await expect(panel.locator('fin-theme-studio fin-theme-preview')).toBeVisible();
      await menu.locator('button').last().tap();
      await expect(menu.locator('button').last()).toHaveAttribute('aria-current', 'page');
      await expect(titulo).toBeVisible();
    });
    test('El nombre largo de la organización se lee en cabecera y tabla', async ({ apiComo, paginaComo }) => {
      test.skip(
        !/^finanzas_e2e_admin_tableta_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
          new URL(apiUrl).hostname !== 'localhost',
        'Solo con datos sintéticos locales',
      );
      const api = await apiComo('superadmin');
      const pagina = await paginaComo('superadmin');
      await pagina.setViewportSize(viewport);
      const lista = await api.exigir<{ items: { name: string }[] }>(
        'GET',
        '/api/v1/superadmin/organizations?page=1&size=25',
      );
      const largo = 'Organización de Prueba con Nombre Especialmente Largo para ambas orientaciones';
      await pagina.route(/\/api\/v1\/superadmin\/organizations(?:[?].*)?$/, async (route) => {
        if (route.request().method() !== 'GET') return route.continue();
        const response = await route.fetch();
        await route.fulfill({
          response,
          json: { ...lista, items: lista.items.map((org) => ({ ...org, name: largo })) },
        });
      });
      await ir(pagina, 'admin?tab=organizations');
      const vista = pagina.locator('[data-slot=admin-tableta]');
      const titulo = vista.locator('[data-slot=organizacion-en-tableta] [data-slot=select-value]');
      await expect(titulo).toContainText(largo);
      const nombre = vista
        .locator('[data-slot=nombre-organizacion-tableta-fila]')
        .getByText(largo, { exact: true })
        .first();
      await expect(nombre).toBeVisible();
      const cortes = await Promise.all(
        [titulo, nombre].map((loc) =>
          loc.evaluate((el) => Math.max(el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight)),
        ),
      );
      expect(cortes).toEqual([0, 0]);
      const menu = pagina.locator('[data-tour=menu-colapsar]');
      await expect(menu).toHaveAttribute('aria-expanded', 'false');
      await menu.click();
      await expect(menu).toHaveAttribute('aria-expanded', 'true');
      await menu.click();
      await expect(menu).toHaveAttribute('aria-expanded', 'false');
      const fila = vista.locator('[data-slot=fila-de-organizacion-tableta]').filter({ hasText: largo }).first();
      const gestionar = fila.getByRole('button', { name: /^Gestionar:/ });
      await expect(gestionar).toBeVisible();
      expect((await gestionar.boundingBox())!.height).toBeGreaterThanOrEqual(24);
      await gestionar.click();
      const panel = pagina.getByTestId('gestion-organizacion-tableta');
      await expect(panel).toBeVisible();
      await expect(panel.getByRole('tab', { name: 'Miembros' })).toHaveAttribute('aria-selected', 'true');
      await expect(panel.locator('app-organization-miembros')).toBeVisible();
      await expect
        .poll(() => panel.evaluate((el) => Math.ceil(el.getBoundingClientRect().right)))
        .toBeLessThanOrEqual(viewport.width);
      await pagina.keyboard.press('Escape');
      await expect(panel).toBeHidden();
      await expect(gestionar).toBeVisible();
      expect(await pagina.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    });
    test('El directorio muestra diez de cincuenta y permite buscar sin ocupar la barra con filtros', async ({
      apiComo,
      paginaComo,
    }) => {
      test.skip(
        !/^finanzas_e2e_admin_tableta_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
          new URL(apiUrl).hostname !== 'localhost',
        'Solo con datos sintéticos locales',
      );
      const api = await apiComo('superadmin');
      const pagina = await paginaComo('superadmin');
      await pagina.setViewportSize(viewport);
      const sesion = await api.exigir<{ organization: { id: string; name: string } }>('GET', '/api/v1/session');
      const org = sesion.organization;
      const items = Array.from({ length: 50 }, (_, i) => {
        const n = String(i + 1).padStart(2, '0');
        return {
          id: 'demo-' + n,
          displayName: 'Usuario ficticio ' + n,
          email: 'usuario' + n + '@ejemplo.test',
          isActive: true,
          roles: ['Revisión'],
          capabilities: [],
          memberships: [
            {
              id: 'm-' + n,
              organizationId: org.id,
              organizationName: org.name,
              status: 'Active',
              roles: [],
              effectiveCapabilities: [],
              effectivePermissions: [],
            },
          ],
        };
      });
      const consultas: { page: number; size: number; search: string }[] = [];
      await pagina.route(/\/api\/v1\/superadmin\/users(?:[?].*)?$/, async (route) => {
        if (route.request().method() !== 'GET') return route.continue();
        const url = new URL(route.request().url());
        const page = Number(url.searchParams.get('page') || 1);
        const size = Number(url.searchParams.get('size') || 10);
        const search = (url.searchParams.get('search') || '').toLowerCase();
        const matches = items.filter((u) => u.displayName.toLowerCase().includes(search) || u.email.includes(search));
        consultas.push({ page, size, search });
        // El mock debe ser JSON plano: no heredar Content-Type ni longitud de la respuesta real cifrada.
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          json: {
            items: matches.slice((page - 1) * size, page * size),
            page,
            size,
            total: matches.length,
            totalPages: Math.ceil(matches.length / size),
            hasNext: page * size < matches.length,
          },
        });
      });
      await ir(pagina, 'admin?tab=users');
      const zona = pagina.locator('[data-slot=zona-de-lista-admin-tableta]');
      const filas = zona.locator('[data-slot=fila-de-usuario-tableta]');
      await expect(filas).toHaveCount(10);
      await expect(zona.locator('fin-pager')).toContainText('50');
      const alturas = await pagina.evaluate(() => ({
        pagina: document.documentElement.scrollHeight - document.documentElement.clientHeight,
        lista: document.querySelector('[data-slot=directorio-de-usuarios-tableta]')?.scrollHeight ?? 0,
        altoLista: document.querySelector('[data-slot=directorio-de-usuarios-tableta]')?.clientHeight ?? 0,
      }));
      expect(alturas.pagina).toBeLessThanOrEqual(1);
      expect(alturas.altoLista).toBeLessThanOrEqual(alturas.lista);
      await expect(zona.locator('fin-pager')).toBeInViewport();
      const filtros = zona.locator('[data-slot=abrir-filtros-usuarios-tableta]');
      await filtros.click();
      await expect(pagina.getByRole('combobox', { name: /^Rol/ })).toBeVisible();
      await pagina.keyboard.press('Escape');
      await zona.locator('fin-pager').getByRole('button', { name: '5', exact: true }).click();
      await expect.poll(() => consultas.some((c) => c.page === 5 && c.size === 10 && c.search === '')).toBe(true);
      await expect(filas).toHaveCount(10);
      await expect(filas.last()).toContainText('Usuario ficticio 50');
      await zona.locator('fin-search-field input').fill('Usuario ficticio 50');
      await expect
        .poll(() => consultas.some((c) => c.page === 1 && c.size === 10 && c.search === 'usuario ficticio 50'))
        .toBe(true);
      await expect(filas).toHaveCount(1);
      await expect(filas.first()).toContainText('Usuario ficticio 50');
    });
    test('Resumen cambia por toque sin desplazar toda la página', async ({ page }) => {
      test.skip(
        !/^finanzas_e2e_admin_tableta_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
          new URL(apiUrl).hostname !== 'localhost',
        'Solo con datos sintéticos locales',
      );
      await ir(page, 'admin?tab=users');
      const resumen = page.locator('[data-slot=riel-de-secciones] [data-seccion=summary]');
      await resumen.tap();
      await expect(resumen).toHaveAttribute('aria-current', 'page');
      const cuerpo = page.locator('[data-slot=cuerpo-de-seccion-admin-tableta]');
      const datos = cuerpo.locator('[data-slot=admin-resumen-compacto-tableta]');
      await expect(datos).toBeVisible();
      await expect(cuerpo.locator('[data-slot=admin-summary-breve-tableta]')).toBeVisible();
      await expect(cuerpo.locator('[data-slot=admin-summary-breve-tableta] table')).toHaveCount(0);
      await expect(datos.locator('[data-slot=dato-resumen-tableta]')).not.toHaveCount(0);
      expect((await datos.boundingBox())!.height).toBeLessThanOrEqual(160);
      const pistaDatos = cuerpo.locator('[data-slot=admin-summary-indicadores] [data-slot=pista-riel-tableta]');
      expect(await pistaDatos.evaluate((el) => getComputedStyle(el).scrollbarWidth)).toBe('none');
      expect(
        await datos.evaluate(
          (el) => new Set([...el.children].map((item) => Math.round(item.getBoundingClientRect().top))).size,
        ),
      ).toBe(1);
      const menu = page.locator('[data-slot=riel-de-secciones]');
      const pistaMenu = page.locator('app-admin-tableta-navegacion [data-slot=pista-riel-tableta]');
      expect(await pistaMenu.evaluate((el) => getComputedStyle(el).scrollbarWidth)).toBe('none');
      const resumenCompleto = cuerpo.locator('[data-slot=admin-summary-indicadores]');
      const siguiente = resumenCompleto.locator('[data-slot=riel-continuidad-derecha]');
      const anterior = resumenCompleto.locator('[data-slot=riel-continuidad-izquierda]');
      const desborda = await pistaDatos.evaluate((el) => el.scrollWidth - el.clientWidth > 2);
      await expect(resumenCompleto.locator('[data-slot=punto-riel-tableta]')).toHaveCount(0);
      if (desborda) {
        await expect(siguiente).toBeVisible();
        await pistaDatos.press('End');
        await expect(anterior).toBeVisible();
        await expect(siguiente).toHaveCount(0);
        expect(await pistaDatos.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
      } else {
        await expect(siguiente).toHaveCount(0);
        await expect(anterior).toHaveCount(0);
      }
      await expect(resumen).toBeInViewport();
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight),
      ).toBeLessThanOrEqual(1);
      expect(await cuerpo.evaluate((el) => getComputedStyle(el).overflowY)).toBe('auto');
    });
    test('Funcionalidades pagina y reinicia al buscar', async ({ paginaComo }) => {
      const pagina = await paginaComo('superadmin');
      await pagina.setViewportSize(viewport);
      const marcas = Array.from({ length: 23 }, (_, i) => ({
        key: 'prueba_tableta_' + String(i).padStart(2, '0'),
        organizationId: null,
        userId: null,
        updatedAt: '2026-12-20T12:00:00Z',
        isEnabled: true,
      }));
      await pagina.route(/\/api\/v1\/superadmin\/feature-flags(?:[?].*)?$/, (route) =>
        route.request().method() === 'GET' ? route.fulfill({ json: marcas }) : route.continue(),
      );
      await ir(pagina, 'admin?tab=flags');
      const vista = pagina.locator('[data-slot=funcionalidades-espacio]');
      const filas = vista.locator('tbody tr');
      const paginador = vista.locator('[data-slot=paginador-funcionalidades]');
      await expect(filas).toHaveCount(10);
      await paginador.getByRole('button', { name: '2', exact: true }).tap();
      await expect(filas.first()).toContainText('prueba_tableta_10');
      await paginador.getByRole('button', { name: '3', exact: true }).tap();
      await expect(filas).toHaveCount(3);
      await vista.locator('[data-tour=admin-banderas-buscar] input').fill('prueba_tableta_00');
      await expect(filas).toHaveCount(1);
      await expect(filas.first()).toContainText('prueba_tableta_00');
      expect(await pagina.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    });
    test('Auditoría conserva navegación y paginador con desplazamiento interno de filas', async ({
      paginaComo,
      apiComo,
    }) => {
      test.skip(
        !/^finanzas_e2e_admin_tableta_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
          new URL(apiUrl).hostname !== 'localhost',
        'Solo con datos sintéticos locales',
      );
      const pagina = await paginaComo('superadmin');
      await pagina.setViewportSize(viewport);
      const api = await apiComo('superadmin');
      const sesion = await api.exigir<{ organization: { id: string } }>('GET', '/api/v1/session');
      await pagina.route(/\/api\/v1\/superadmin\/audit(?:[?].*)?$/, (route) => {
        const query = new URL(route.request().url()).searchParams;
        const page = Number(query.get('page') ?? 1);
        const size = Number(query.get('size') ?? 25);
        const total = 32;
        const offset = (page - 1) * size;
        return route.fulfill({
          json: {
            page,
            size,
            total,
            items: Array.from({ length: Math.min(size, total - offset) }, (_, i) => ({
              id: 'auditoria-prueba-' + (offset + i),
              organizationId: sesion.organization.id,
              userId: null,
              actorUserId: null,
              entityType: 'account',
              entityId: null,
              traceId: '',
              changesJson: null,
              action: 'event.tableta.' + (offset + i),
              createdAt: '2026-12-20T12:00:00Z',
            })),
          },
        });
      });
      await ir(pagina, 'admin?tab=audit');
      const paginaAdmin = pagina.locator('app-admin[data-columnas-fijas]');
      const cuerpo = paginaAdmin.locator('[data-slot=cuerpo-de-seccion-admin-tableta][data-tablas-fijas]');
      const tabla = cuerpo.locator('app-admin-audit-tabla [data-testid=table-scroll]');
      await expect(tabla.locator('tbody tr')).toHaveCount(25);
      const paginador = cuerpo.locator('[data-slot=paginador-auditoria-tableta]');
      await expect(paginador).toBeInViewport();
      const menu = paginaAdmin.locator('[data-slot=riel-de-secciones]');
      const ubicacionMenu = await menu.boundingBox();
      const inicioPaginador = await paginador.boundingBox();
      const desplazamiento = await tabla.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
        return {
          exceso: el.scrollHeight - el.clientHeight,
          mueve: el.scrollTop,
          overflow: getComputedStyle(el).overflowY,
        };
      });
      expect(desplazamiento.exceso).toBeGreaterThan(0);
      expect(desplazamiento.mueve).toBeGreaterThan(0);
      expect(['auto', 'scroll']).toContain(desplazamiento.overflow);
      expect(await menu.boundingBox()).toEqual(ubicacionMenu);
      expect(await paginador.boundingBox()).toEqual(inicioPaginador);
      const finDeTabla = await tabla.evaluate((elemento) => elemento.getBoundingClientRect().bottom);
      expect((await paginador.boundingBox())!.y).toBeGreaterThanOrEqual(finDeTabla - 1);
      expect(await pagina.evaluate(() => window.scrollY)).toBe(0);
      expect(
        await pagina.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight),
      ).toBeLessThanOrEqual(1);
      await paginador.getByRole('button', { name: '2', exact: true }).tap();
      await expect(tabla.locator('tbody tr')).toHaveCount(7);
      await expect(tabla.locator('tbody tr').first()).toContainText('event.tableta.25');
      await expect(paginador).toBeInViewport();
      expect(await pagina.evaluate(() => window.scrollY)).toBe(0);
      expect(await pagina.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    });
  });
}
