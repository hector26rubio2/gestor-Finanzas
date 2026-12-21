import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Administración Ultrawide: cabecera y resumen aprovechan el ancho útil', async ({ page }, info) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'admin');
  const raiz = page.locator('[data-slot="admin-ultra"]');
  const cabecera = raiz.locator('[data-slot="cabecera-admin-ultra"]');
  const nav = cabecera.locator('[data-slot="riel-de-admin"]');
  const zona = raiz.locator('[data-slot="zona-de-seccion"]');
  await expect(cabecera.getByRole('heading', { name: 'Administración', exact: true })).toBeVisible();
  await expect(cabecera.getByRole('combobox')).toBeVisible();
  await expect(raiz.getByRole('combobox').first()).toBeVisible();
  await expect(nav.getByRole('button', { name: 'Resumen', exact: true })).toHaveAttribute('aria-current', 'page');
  for (const [width, height] of [
    [2560, 840],
    [2560, 1080],
    [3440, 1440],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(zona.locator('[data-slot="admin-summary-usuarios"]')).toBeVisible();
    const m = await raiz.evaluate(async (el) => {
      await document.fonts.ready;
      await new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));
      const medir = (sel: string) => el.querySelector<HTMLElement>(sel)!.getBoundingClientRect().toJSON() as DOMRect;
      const zona = el.querySelector<HTMLElement>('[data-slot="zona-de-seccion"]')!;
      return {
        ancho: el.getBoundingClientRect().width,
        cabecera: medir('[data-slot="cabecera-admin-ultra"]'),
        zona: medir('[data-slot="zona-de-seccion"]'),
        usuarios: medir('[data-slot="admin-summary-usuarios"]'),
        indicadores: medir('[data-slot="admin-summary-indicadores"]'),
        indicadoresX: Array.from(
          el.querySelectorAll('[data-slot="admin-kpi-compacto"]'),
          (x) => x.getBoundingClientRect().toJSON() as DOMRect,
        ),
        orgs: medir('[data-slot="admin-summary-organizaciones"]'),
        actividad: medir('[data-slot="admin-summary-actividad"]'),
        scrollX: zona.scrollWidth - zona.clientWidth,
        scrollY: zona.scrollHeight - zona.clientHeight,
      };
    });
    expect(m.cabecera.bottom).toBeLessThan(m.zona.top);
    expect(m.zona.width).toBeGreaterThanOrEqual(m.ancho - 1);
    expect(m.usuarios.right).toBeLessThan(m.orgs.left);
    expect(m.indicadores.right).toBeLessThan(m.orgs.left);
    expect(m.orgs.top).toBeCloseTo(m.indicadores.top, 0);
    expect(m.indicadores.bottom).toBeLessThan(m.usuarios.top);
    expect(m.indicadoresX).toHaveLength(5);
    expect(new Set(m.indicadoresX.map((r) => Math.round(r.top))).size).toBe(1);
    await expect(zona.locator('footer [finTableFooterActions]')).toHaveCount(3);
    const altoPies = await zona.locator('fin-table footer').evaluateAll((pies) => pies.map((pie) => pie.clientHeight));
    expect(altoPies).toHaveLength(3);
    expect(Math.max(...altoPies)).toBeLessThanOrEqual(42);
    const medidor = zona.getByRole('meter', { name: /Usuarios activos/ });
    await expect(medidor).toHaveAttribute('aria-valuenow', /^\d+$/);
    expect(m.orgs.bottom).toBeLessThan(m.actividad.top);
    expect(m.scrollX, `desborde a ${width}×${height}`).toBeLessThanOrEqual(2);
    expect(m.scrollY, `desplazamiento exterior a ${width}×${height}`).toBeLessThanOrEqual(2);
    if (width === 2560 && height === 1080) {
      const path = info.outputPath('administracion-resumen-ultrawide.png');
      await raiz.screenshot({ path });
      await info.attach('resumen-ultrawide', { path, contentType: 'image/png' });
    }
  }
});

test('Administración Ultrawide: las siete secciones comparten marco y respetan la ruta', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'admin');
  const raiz = page.locator('[data-slot="admin-ultra"]');
  const cabecera = raiz.locator('[data-slot="cabecera-admin-ultra"]');
  const nav = cabecera.locator('[data-slot="riel-de-admin"]');
  for (const id of ['users', 'roles', 'organizations', 'flags', 'audit', 'errors', 'summary']) {
    const boton = nav.locator(`[data-seccion="${id}"]`);
    await expect(boton).toBeVisible();
    await boton.focus();
    await page.keyboard.press('Enter');
    await expect(boton).toHaveAttribute('aria-current', 'page');
    if (id !== 'summary') await expect(page).toHaveURL(new RegExp(`tab=${id}`));
    const geometria = await raiz.evaluate((el) => {
      const h = el.querySelector<HTMLElement>('[data-slot="cabecera-admin-ultra"]')!.getBoundingClientRect();
      const panel = el.lastElementChild as HTMLElement;
      return {
        superior: h.bottom,
        panel: panel.getBoundingClientRect().top,
        ancho: h.width,
        anchoPanel: panel.getBoundingClientRect().width,
        desborde: panel.scrollWidth - panel.clientWidth,
      };
    });
    expect(geometria.panel).toBeGreaterThan(geometria.superior);
    expect(geometria.anchoPanel).toBeCloseTo(geometria.ancho, 0);
    expect(geometria.desborde).toBeLessThanOrEqual(2);
  }
});

test('Resumen Escritorio compacta la paginación de Organizaciones y Actividad', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await ir(page, 'admin');
  for (const slot of ['admin-summary-organizaciones', 'admin-summary-actividad']) {
    const panel = page.locator('[data-slot="' + slot + '"]');
    const pie = panel.locator('fin-table footer');
    await expect(pie).toBeVisible();
    const medidas = await pie.evaluate((el) => ({
      alto: el.clientHeight,
      desborde: el.scrollWidth - el.clientWidth,
      accion: el.closest('app-admin-panel')!.querySelector('header button')!.getBoundingClientRect().height,
    }));
    expect(medidas.alto).toBeLessThanOrEqual(48);
    expect(medidas.desborde).toBeLessThanOrEqual(1);
    expect(medidas.accion).toBeLessThanOrEqual(30);
  }
});
