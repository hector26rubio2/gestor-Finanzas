import type { Page, Route } from '@playwright/test';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

async function responderEnPrueba(route: Route, datos: unknown): Promise<void> {
  const origin = await route.request().headerValue('origin');
  await route.fulfill({
    json: datos,
    headers: origin ? { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' } : undefined,
  });
}

test('Usuarios Ultrawide: búsqueda y filtros Spartan, ficha lateral y actividad sin otro scroll exterior', async ({
  page,
  apiComo,
}) => {
  const api = await apiComo('superadmin');
  const base = await api.exigir<{ items: { id: string; displayName: string; email: string }[] }>(
    'GET',
    '/api/v1/superadmin/users?page=1&size=10',
  );
  await page.route(/\/api\/v1\/superadmin\/users[?].*$/, async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const extra = Array.from({ length: 10 - base.items.length }, (_, i) => ({
      ...base.items[0],
      id: 'usuario-e2e-' + i,
      displayName: 'ZZZ Usuario de paginación ' + i,
      email: 'zz-selector-' + i + '@finanzas.test',
    }));
    await responderEnPrueba(route, {
      ...base,
      items: [...base.items, ...extra],
      page: 1,
      size: 10,
      total: 20,
      totalPages: 2,
      hasNext: true,
    });
  });
  await page.route(/\/api\/v1\/superadmin\/audit[?].*userId=/, async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const items = Array.from({ length: 45 }, (_, i) => ({
      id: 'actividad-e2e-' + i,
      action: 'Evento sintético ' + (i + 1),
      entityType: 'usuario',
      createdAt: '2026-10-01T12:00:00Z',
    }));
    await responderEnPrueba(route, {
      items,
      page: 1,
      size: items.length,
      total: items.length,
      totalPages: 1,
      hasNext: false,
    });
  });

  await page.setViewportSize({ width: 2560, height: 960 });
  await ir(page, 'admin?tab=users');
  const consola = page.locator('[data-slot="consola-ultra-de-usuarios"]');
  const tabla = consola.locator('[data-tour="admin-usuarios"]');
  const detalle = consola.locator('[data-slot="detalle-de-usuario"]');
  await expect(tabla).toBeVisible();
  await expect(consola.locator('[data-slot="barra-de-usuarios"] fin-select')).toHaveCount(2);
  const pager = consola.locator('[data-slot="tabla-de-usuarios"] fin-pager');
  await expect(pager).toBeVisible();
  expect((await pager.boundingBox())!.height).toBeLessThanOrEqual(48);
  await expect(consola.locator('[data-slot="cuerpo-de-usuarios"] fin-pager')).toHaveCount(0);
  await tabla
    .getByRole('button', { name: /^Gestionar:/ })
    .last()
    .focus();
  await page.keyboard.press('Tab');
  expect(await pager.evaluate((el) => el.contains(el.ownerDocument.activeElement))).toBe(true);

  const gestionar = tabla.getByRole('button', { name: /^Gestionar:/ }).first();
  expect((await gestionar.boundingBox())!.height).toBeLessThanOrEqual(38);
  const nombre = (await gestionar.getAttribute('aria-label'))!.replace(/^Gestionar:\s*/, '');
  await gestionar.focus();
  await page.keyboard.press('Enter');
  await expect(gestionar).toHaveAttribute('aria-pressed', 'true');
  await expect(detalle.getByRole('heading', { name: nombre })).toBeVisible();
  const tabs = detalle.getByRole('tablist');
  const tab = (name: string) => tabs.getByRole('tab', { name, exact: true });
  const permisos = tab('Permisos efectivos');
  const primerModulo = detalle.locator('[data-slot="permisos-efectivos"] details').first();
  await expect(primerModulo).not.toHaveAttribute('open', '');
  await primerModulo.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(primerModulo).toHaveAttribute('open', '');
  await expect(primerModulo.locator('li').first()).toBeVisible();

  for (const width of [2560, 3440]) {
    await page.setViewportSize({ width, height: 960 });
    await expect(permisos).toHaveAttribute('aria-selected', 'true');
    await expect(detalle.locator('[data-slot="lista-actividad-del-usuario"]')).toBeHidden();
    await expect(detalle.getByRole('heading', { name: 'Permisos efectivos' })).toBeVisible();
    await expect(detalle.locator('[data-slot="permisos-efectivos"]')).toBeVisible();
    expect(await detalle.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    expect(await consola.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    const botonPermisos = await permisos.boundingBox();
    const panel = await detalle.getByRole('tabpanel', { name: 'Permisos efectivos' }).boundingBox();
    expect(panel!.y).toBeGreaterThan(botonPermisos!.y);
    await permisos.focus();
    await page.keyboard.press('ArrowRight');
    await expect(tab('Actividad reciente')).toBeFocused();
    await expect(detalle.getByRole('heading', { name: 'Actividad reciente' })).toBeVisible();

    const actividad = detalle.locator('[data-slot="lista-actividad-del-usuario"]');
    await expect(actividad.locator('li')).toHaveCount(45);
    const posicionTabs = await tabs.boundingBox();
    const posicionFicha = await detalle.locator('header').boundingBox();
    await actividad.hover();
    await page.mouse.wheel(0, 500);
    await expect.poll(() => actividad.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect((await tabs.boundingBox())!.y).toBeCloseTo(posicionTabs!.y, 1);
    expect((await detalle.locator('header').boundingBox())!.y).toBeCloseTo(posicionFicha!.y, 1);
    expect(await detalle.getByRole('tabpanel', { name: 'Actividad reciente' }).evaluate((el) => el.scrollTop)).toBe(0);

    await page.keyboard.press('ArrowLeft');
    await expect(permisos).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(tab('Rol asignado')).toBeFocused();
    await expect(detalle.getByRole('heading', { name: 'Rol asignado' })).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(tab('Organización')).toBeFocused();
    await expect(detalle.getByRole('tabpanel', { name: 'Organización' })).toBeVisible();
    await permisos.click();
    await expect(detalle.locator('[data-slot="lista-actividad-del-usuario"]')).toBeHidden();
    expect(await consola.evaluate((el) => el.scrollTop)).toBe(0);
  }

  await expect(detalle.locator('[data-slot="ficha-del-usuario"] app-ficha-usuario')).toBeVisible();
  const medidas = await consola.evaluate((el) => {
    const t = el.querySelector('[data-slot="tabla-de-usuarios"]')!.getBoundingClientRect();
    const d = el.querySelector('[data-slot="detalle-de-usuario"]')!.getBoundingClientRect();
    return { ancho: el.clientWidth, scroll: el.scrollWidth, derecho: t.right, izquierda: d.left };
  });
  expect(medidas.scroll).toBeLessThanOrEqual(medidas.ancho);
  expect(medidas.derecho).toBeLessThan(medidas.izquierda);
  await page.setViewportSize({ width: 2560, height: 960 });
  await test.info().attach('Usuarios Ultrawide', { body: await page.screenshot(), contentType: 'image/png' });
});

async function prepararOrganizacionConIdentificadorLargo(
  page: Page,
  base: { items: { slug: string }[] },
): Promise<string> {
  const idLargo = 'identificador-organizacion-' + 'sindivisores'.repeat(28);
  await page.route(/\/api\/v1\/superadmin\/organizations(?:[?].*)?$/, async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    await responderEnPrueba(route, {
      ...base,
      items: base.items.map((org, i) => (i === 0 ? { ...org, slug: idLargo } : org)),
    });
  });
  return idLargo;
}

test('Organizaciones Ultrawide: el identificador largo se lee completo en un tooltip Spartan', async ({
  page,
  apiComo,
}) => {
  await page.setViewportSize({ width: 2560, height: 960 });
  const api = await apiComo('superadmin');
  const base = await api.exigir<{ items: { slug: string }[] }>(
    'GET',
    '/api/v1/superadmin/organizations?page=1&size=25',
  );
  const idLargo = await prepararOrganizacionConIdentificadorLargo(page, base);
  await ir(page, 'admin?tab=organizations');
  const idMostrado = page
    .locator('[data-slot="consola-ultra-de-organizaciones"] [data-slot="identificador-de-organizacion"]')
    .first();
  await expect(idMostrado).not.toHaveAttribute('title');
  await idMostrado.hover();
  const tooltip = page.getByRole('tooltip', { name: idLargo, exact: true });
  await expect(tooltip).toBeVisible();
  const cajaTooltip = (await tooltip.boundingBox())!;
  expect(cajaTooltip.x).toBeGreaterThanOrEqual(0);
  expect(cajaTooltip.x + cajaTooltip.width).toBeLessThanOrEqual(2560);
  await page.mouse.move(5, 5);
  await expect(tooltip).toBeHidden();
  await expect(idMostrado).toHaveCSS('text-overflow', 'ellipsis');
  await expect.poll(() => idMostrado.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
});

test('Organizaciones Ultrawide: tabla y gestión de miembros en la misma pantalla; escritorio conserva su ficha', async ({
  page,
  apiComo,
}) => {
  await page.setViewportSize({ width: 2560, height: 960 });
  const api = await apiComo('superadmin');
  const base = await api.exigir<{ items: { slug: string }[] }>(
    'GET',
    '/api/v1/superadmin/organizations?page=1&size=25',
  );
  await prepararOrganizacionConIdentificadorLargo(page, base);

  await ir(page, 'admin?tab=organizations');
  const consola = page.locator('[data-slot="consola-ultra-de-organizaciones"]');
  const detalle = consola.locator('[data-slot="detalle-de-organizacion"]');
  await expect(consola.locator('fin-table')).toBeVisible();
  expect((await consola.locator('fin-table footer').boundingBox())!.height).toBeLessThanOrEqual(50);
  const idMostrado = consola.locator('[data-slot="identificador-de-organizacion"]').first();
  for (const width of [2560, 3440]) {
    await page.setViewportSize({ width, height: 960 });
    const rect = await consola.locator('[data-testid="table-scroll"]').evaluate((el) => ({
      disponible: el.clientWidth,
      requerido: el.scrollWidth,
      accion: el.querySelector<HTMLElement>('button[aria-label^="Gestionar:"]')!.getBoundingClientRect().right,
      borde: el.getBoundingClientRect().right,
    }));
    expect(rect.requerido).toBeLessThanOrEqual(rect.disponible + 2);
    expect(rect.accion).toBeLessThanOrEqual(rect.borde);
  }
  await page.setViewportSize({ width: 2560, height: 960 });

  const gestionar = consola.getByRole('button', { name: /^Gestionar:/ }).first();
  expect((await gestionar.boundingBox())!.height).toBeLessThanOrEqual(38);
  const nombre = (await gestionar.getAttribute('aria-label'))!.replace(/^Gestionar:\s*/, '');
  await gestionar.focus();
  await page.keyboard.press('Enter');
  await expect(gestionar).toHaveAttribute('aria-pressed', 'true');
  await expect(detalle.getByRole('heading', { name: nombre })).toBeVisible();
  await expect(detalle.locator('[data-slot="lista-miembros"]')).toBeVisible();
  await expect(detalle.locator('[data-slot="ver-todos"]')).toHaveCount(0);
  const miembro = detalle.getByRole('searchbox').first();
  await miembro.fill('Sin coincidencia única en fixture');
  await expect(detalle.locator('[data-slot="lista-miembros"]')).toContainText(
    /Sin resultados|Todavía no tiene miembros/i,
  );
  await miembro.clear();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const geometria = await consola.evaluate((el) => {
    const lista = el.querySelector('app-admin-panel')!.getBoundingClientRect();
    const detalle = el.querySelector('[data-slot="detalle-de-organizacion"]')!.getBoundingClientRect();
    return {
      alto: el.clientHeight,
      altoContenido: el.scrollHeight,
      finalLista: lista.right,
      inicioDetalle: detalle.left,
    };
  });
  expect(geometria.altoContenido).toBeLessThanOrEqual(geometria.alto + 1);
  expect(geometria.finalLista).toBeLessThan(geometria.inicioDetalle);
  await test.info().attach('Organizaciones Ultrawide', { body: await page.screenshot(), contentType: 'image/png' });

  await page.setViewportSize({ width: 1440, height: 900 });
  await ir(page, 'admin?tab=organizations');
  const consolaEscritorio = page.locator('[data-slot="consola-ultra-de-organizaciones"]');
  await expect(consolaEscritorio).toHaveCount(1);
  await consolaEscritorio
    .getByRole('button', { name: /^Gestionar:/ })
    .first()
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(
    consolaEscritorio.locator('[data-slot="detalle-de-organizacion"]').getByRole('heading', { name: nombre }),
  ).toBeVisible();
});

test('Gestionar Organizaciones: funciones y sumar persona sin perder miembros ni desplazar la ficha', async ({
  page,
  apiComo,
  vigilancia,
}) => {
  const api = await apiComo('superadmin');
  const organizaciones = await api.exigir<{ items: { id: string }[] }>(
    'GET',
    '/api/v1/superadmin/organizations?page=1&size=25',
  );
  const id = organizaciones.items[0].id;
  const prefijo = '/api/v1/superadmin/organizations/' + id;
  const miembros = await api.exigir<{ displayName: string; roles: readonly string[] }[]>('GET', prefijo + '/members');
  const banderas = await api.exigir<{ key: string }[]>('GET', prefijo + '/feature-flags');
  await page.route('**' + prefijo + '/members', (route) =>
    responderEnPrueba(route, [
      ...miembros,
      ...Array.from({ length: 27 }, (_, i) => ({
        membershipId: 'organizacion-miembro-' + i,
        userId: 'usuario-ficticio-' + i,
        displayName: '00 Miembro ficticio ' + i,
        email: 'miembro' + i + '@finanzas.test',
        roles: ['Colaborador'],
        status: 'Active',
        createdAt: '2030-12-01T12:00:00Z',
      })),
    ]),
  );
  await page.route('**' + prefijo + '/feature-flags', (route) =>
    responderEnPrueba(
      route,
      Array.from({ length: 26 }, (_, i) => ({
        ...banderas[0],
        key: 'funcion-ficticia-' + (i + 1),
        source: 'global',
        isEnabled: i % 2 === 0,
      })),
    ),
  );

  await page.setViewportSize({ width: 2560, height: 840 });
  await ir(page, 'admin?tab=organizations');
  const consola = page.locator('[data-slot="consola-ultra-de-organizaciones"]');
  await consola
    .getByRole('button', { name: /^Gestionar:/ })
    .first()
    .click();
  const detalle = consola.locator('[data-slot="detalle-de-organizacion"]');
  const tabs = detalle.getByRole('tablist');
  const funciones = tabs.getByRole('tab', { name: 'Funcionalidades' });
  const roles = tabs.getByRole('tab', { name: 'Roles', exact: true });
  const listaMiembros = detalle.locator('[data-slot="lista-miembros"]');
  const sumar = detalle.locator('[data-slot="sumar-persona"]');
  const ingreso = detalle.locator('#alta-de-miembro');
  const guia = (el: typeof detalle) => el.evaluate((node) => node.getBoundingClientRect().top);
  const dejaPaginaFija = async () => {
    expect(
      await detalle.evaluate((el) => ({ alturaExtra: el.scrollHeight - el.clientHeight, top: el.scrollTop })),
    ).toEqual({ alturaExtra: 0, top: 0 });
    expect(await consola.evaluate((el) => el.scrollTop)).toBe(0);
  };

  for (const { width, height } of [
    { width: 2560, height: 840 },
    { width: 3440, height: 1080 },
  ]) {
    await page.setViewportSize({ width, height });
    await expect(roles).toHaveAttribute('aria-selected', 'true');
    await expect(sumar).toBeInViewport();
    await expect(funciones).toBeInViewport();
    await expect(listaMiembros.getByRole('listitem')).toHaveCount(20);
    const alturaCabecera = await guia(detalle.locator('header'));
    const alturaAccion = await guia(sumar);
    const pager = detalle.locator('fin-pager');
    const alturaPaginador = await guia(pager);
    await listaMiembros.evaluate((el) => {
      el.scrollTop = 0;
    });
    await listaMiembros.hover();
    await page.mouse.wheel(0, 500);
    await expect.poll(() => listaMiembros.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect(await guia(sumar)).toBeCloseTo(alturaAccion, 1);
    expect(await guia(pager)).toBeCloseTo(alturaPaginador, 1);
    await dejaPaginaFija();

    await roles.focus();
    await page.keyboard.press('ArrowRight');
    await expect(funciones).toHaveAttribute('aria-selected', 'true');
    const listaFunciones = detalle.locator('[data-slot="funciones-de-organizacion"]');
    await expect(listaFunciones.getByRole('switch')).toHaveCount(26);
    const alturaTabs = await guia(tabs);
    const titulo = detalle.getByRole('heading', { name: 'Funciones de la organización' });
    const alturaTitulo = await guia(titulo);
    await listaFunciones.evaluate((el) => {
      el.scrollTop = 0;
    });
    await listaFunciones.hover();
    await page.mouse.wheel(0, 500);
    await expect.poll(() => listaFunciones.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect(await guia(detalle.locator('header'))).toBeCloseTo(alturaCabecera, 1);
    expect(await guia(tabs)).toBeCloseTo(alturaTabs, 1);
    expect(await guia(titulo)).toBeCloseTo(alturaTitulo, 1);
    await dejaPaginaFija();

    await sumar.click();
    const entrada = ingreso.getByRole('textbox', { name: 'Sumar a una persona' });
    await expect(entrada).toBeFocused();
    await expect(listaMiembros).toBeInViewport();
    await entrada.fill('Colaborador');
    await expect(ingreso.locator('[data-slot="resultados-de-alta"]')).toContainText('Colaborador E2E');
    await expect(listaMiembros).toBeInViewport();
    await expect(pager).toBeInViewport();
    await expect(funciones).toHaveAttribute('aria-selected', 'true');
    await dejaPaginaFija();

    if (width === 3440) {
      await test.info().attach('Gestionar organización: alta, miembros y funcionalidades', {
        body: await page.screenshot(),
        contentType: 'image/png',
      });
    }
    await sumar.click();
    await expect(ingreso).toBeHidden();
    await roles.click();
  }
  expect(vigilancia.escrituras).toEqual([]);
});

test('Organizaciones Escritorio: tabla sin desplazamiento lateral y sidebar desplazable sin barra', async ({
  page,
  apiComo,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const api = await apiComo('superadmin');
  const base = await api.exigir<{ items: { slug: string }[] }>(
    'GET',
    '/api/v1/superadmin/organizations?page=1&size=25',
  );
  const idLargo = await prepararOrganizacionConIdentificadorLargo(page, base);
  await ir(page, 'admin?tab=organizations');
  const tabla = page.locator('app-admin-organizations-tabla fin-table table');
  const idMostrado = tabla.locator('[data-slot="identificador-de-organizacion"]').first();
  await expect(idMostrado).toBeVisible();
  await expect(idMostrado).toHaveCSS('text-overflow', 'ellipsis');
  await expect
    .poll(() =>
      tabla.evaluate((el) => {
        const region = el.closest('fin-table')?.querySelector('[role="region"]') ?? el.parentElement!;
        return Math.max(
          region.scrollWidth - region.clientWidth,
          el.getBoundingClientRect().right - region.getBoundingClientRect().right,
        );
      }),
    )
    .toBeLessThanOrEqual(1);
  await idMostrado.hover();
  await expect(page.getByRole('tooltip', { name: idLargo, exact: true })).toBeVisible();

  const lateral = page.locator('.nav-scroll:visible');
  await expect(lateral).toHaveCSS('scrollbar-width', 'none');
  await expect(lateral).toHaveCSS('overflow-y', 'auto');
  await page.setViewportSize({ width: 1280, height: 430 });
  await expect.poll(() => lateral.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
  await lateral.hover();
  await page.mouse.wheel(0, 180);
  await expect.poll(() => lateral.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
});
