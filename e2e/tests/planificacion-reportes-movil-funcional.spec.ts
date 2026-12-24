import { expect, test } from '../support/fixtures';
import { apiUrl, webUrl, identificadorDeCorrida } from '../support/entorno';
import { analizarAxe, desbordeHorizontal } from '../support/auditoria';
import { ir } from '../support/ui';

const local = () =>
  /^finanzas_e2e_planrep_mobile_\d+$/.test(process.env.E2E_DB_NAME ?? '') &&
  [apiUrl, webUrl].every((url) => new URL(url).hostname === 'localhost');
const ruta = '/api/v1/planning/execution/purchases';

test.use({ hasTouch: true, isMobile: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
test.beforeEach(() => test.skip(!local(), 'Solo base PostgreSQL aislada de auditoría móvil'));

for (const [width, height] of [
  [320, 640],
  [390, 844],
  [430, 932],
] as const) {
  test(`Plan móvil ${width}: metas separadas, siete vistas del simulador y publicación protegida`, async ({
    page,
    apiComo,
    vigilancia,
  }) => {
    const api = await apiComo('superadmin');
    const nombre = `Compra móvil ${width} ${identificadorDeCorrida}`;
    const plan = await api.exigir<{ id: string }>('POST', '/api/v1/planning/plans/purchases', {
      name: nombre,
      layoutJson: JSON.stringify({
        version: 1,
        cambiosDeFlujo: [
          {
            id: 'ingreso-para-compra',
            nombre: 'Entrada ficticia prevista',
            tipo: 'ingreso',
            monto: 10000000,
            desde: 1,
            hasta: 1,
          },
        ],
        compra: { nombre, monto: 90000, cuotas: 1, tasa: 0, mes: 1 },
      }),
    });
    await page.setViewportSize({ width, height });
    await ir(page, 'planning');
    const app = page.locator('app-planning-movil');
    await expect(app.locator('fin-presupuestos-del-plan')).toBeVisible();
    await app.getByRole('tab', { name: 'Metas de ahorro', exact: true }).tap();
    await expect(app.locator('fin-presupuestos-del-plan')).toHaveCount(0);
    const metas = app.locator('fin-metas-del-plan');
    await expect(metas).toBeVisible();
    await metas.getByRole('button', { name: 'Nueva meta' }).tap();
    const meta = page.locator('[data-slot=form-meta-ultra]');
    await meta.getByRole('textbox', { name: 'Nombre de la meta' }).fill(`Ahorro ${width}`);
    await meta.getByRole('textbox', { name: 'Monto objetivo' }).fill('1000000');
    await meta.getByRole('textbox', { name: 'Apartar al mes' }).fill('250000');
    await meta.getByRole('textbox', { name: 'Apartar al mes' }).blur();
    await expect(meta.getByRole('textbox', { name: 'Monto objetivo' })).toHaveValue('1.000.000');
    await expect(meta.getByRole('textbox', { name: 'Apartar al mes' })).toHaveValue('250.000');
    await page.getByRole('button', { name: 'Guardar meta en el plan' }).tap();
    await expect(metas).toContainText(`Ahorro ${width}`);
    await app.getByRole('tab', { name: 'Presupuesto', exact: true }).tap();
    await expect(app.locator('fin-metas-del-plan')).toHaveCount(0);
    const disparador = app.locator('[data-slot=abrir-simulador]');
    await disparador.tap();
    const simulador = page.locator('[data-slot=simulador-en-hoja]');
    await expect(simulador).toBeVisible();
    await simulador.getByRole('tab', { name: 'Compra', exact: true }).tap();
    const menu = simulador.locator('[data-slot=plan-movil]');
    await menu.tap();
    await page.getByRole('menuitemradio', { name: nombre, exact: true }).tap();
    const monto = simulador.locator('[data-slot=parametros-compra] input[finMonto]');
    await expect(monto).toHaveValue('90.000');
    const centro = simulador.locator('[data-slot=lienzo-proyeccion]');
    await expect(centro).toHaveAttribute('aria-busy', 'false');
    const nav = simulador.locator('[data-slot=navegacion-principal-plan]');
    const tabs = nav.getByRole('tab');
    await expect(tabs).toHaveCount(7);
    expect(await nav.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(0);
    for (const tab of await tabs.all()) {
      await tab.scrollIntoViewIfNeeded();
      await tab.tap();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
    }
    const p = simulador.locator('[data-slot=publicar-plan-movil]');
    await monto.fill('90001');
    await p.tap();
    const previa = page.getByRole('region', { name: 'Publicar plan' });
    await expect(previa).toContainText('Guarda primero una copia propia del plan');
    await expect(previa).toBeFocused();
    expect((await api.exigir<{ planId: string }[]>('GET', ruta)).filter((a) => a.planId === plan.id)).toHaveLength(0);
    await previa.getByRole('button', { name: 'Cerrar', exact: true }).tap();
    await expect(p).toBeFocused();
    await monto.fill('90000');
    await p.tap();
    await expect(previa).toContainText('No cambia la caja');
    await previa.getByRole('button', { name: 'Cerrar', exact: true }).tap();
    await expect(p).toBeFocused();
    expect((await api.exigir<{ planId: string }[]>('GET', ruta)).filter((a) => a.planId === plan.id)).toHaveLength(0);
    await p.tap();
    const opciones = previa.getByRole('checkbox');
    await expect(opciones.first()).toBeVisible();
    await opciones.first().check();
    for (const opcion of (await opciones.all()).slice(1)) await opcion.uncheck();
    const marca = vigilancia.marca();
    await previa.getByRole('button', { name: 'Crear pendientes', exact: true }).tap();
    await expect(previa).toBeHidden();
    await expect(p).toBeFocused();
    const acciones = (await api.exigir<{ planId: string; movementId?: string }[]>('GET', ruta)).filter(
      (a) => a.planId === plan.id,
    );
    expect(acciones).toHaveLength(1);
    expect(acciones[0].movementId).toBeNull();
    expect(vigilancia.exitosasDesde(marca, /POST .*\/movements(?:$|\?)/)).toHaveLength(0);
    const axe = await analizarAxe(page);
    expect(
      axe.filter((a) => ['critical', 'serious'].includes(a.impacto ?? '') || a.id === 'landmark-no-duplicate-banner'),
    ).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(simulador).toBeHidden();
    await expect(disparador).toBeFocused();
    const o = await desbordeHorizontal(page);
    expect(o.scroll - o.vista).toBeLessThanOrEqual(1);
  });

  test(`Reportes móvil ${width}: periodos históricos, comparación, filtros y detalle trazable`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await ir(page, 'reports?meses=1&mes=2024-02');
    const app = page.locator('[data-slot=reportes-movil]');
    await expect(app).toBeVisible();
    const fecha = app.locator('[data-slot=fecha-rango-movil]');
    await expect(fecha.locator('time').first()).toHaveAttribute('datetime', '2024-02-01');
    await expect(fecha.locator('time').last()).toHaveAttribute('datetime', '2024-02-29');
    const mes = app.getByRole('combobox', { name: 'Mes de cierre del reporte' });
    await mes.tap();
    await page.getByRole('option', { name: 'marzo', exact: true }).tap();
    await expect(fecha.locator('time').last()).toHaveAttribute('datetime', '2024-03-31');
    const comparar = app.getByRole('combobox', { name: /^Comparar periodos:/ });
    await comparar.tap();
    await page
      .getByRole('option', { name: /Personalizad|Otra fecha|Elegir/i })
      .first()
      .tap();
    const refA = app.getByLabel('Referencia A', { exact: true });
    await refA.fill('2024-02');
    await refA.dispatchEvent('change');
    const refB = app.getByLabel('Referencia B', { exact: true });
    await refB.fill('2024-01');
    await refB.dispatchEvent('change');
    await expect(app.locator('[data-slot=etiquetas-de-comparacion]')).toHaveCount(2);
    await expect(app.locator('[data-slot=etiquetas-de-comparacion]').first()).toContainText('2024-02-29');
    await app.getByRole('tab', { name: 'Explorador', exact: true }).tap();
    const filtros = app.locator('[data-slot=filtros-movil]');
    await expect(filtros).toBeVisible();
    await expect(filtros.locator('[data-slot=chip-de-filtro]')).toHaveCount(4);
    const agregar = filtros.locator('[data-tour=explorador-agregar]');
    await expect(agregar).toBeVisible();
    const objetivo = await agregar.boundingBox();
    expect(objetivo?.width).toBeGreaterThanOrEqual(44);
    expect(objetivo?.height).toBeGreaterThanOrEqual(44);
    const comp = app.locator('[data-slot=comparacion-explorador-plegable]');
    await comp.locator('summary').tap();
    const controles = comp.locator('[data-slot=comparacion-periodica-filtros]');
    await expect(controles).toBeVisible();
    const cajas = await controles.getByRole('combobox').evaluateAll((es) =>
      es.map((el) => ({
        x: el.getBoundingClientRect().x,
        y: el.getBoundingClientRect().y,
        w: el.getBoundingClientRect().width,
        h: el.getBoundingClientRect().height,
      })),
    );
    expect(cajas.length).toBeGreaterThanOrEqual(4);
    for (const c of cajas) {
      expect(c.w).toBeGreaterThanOrEqual(44);
      expect(c.h).toBeGreaterThanOrEqual(44);
    }
    for (let a = 0; a < cajas.length; a++)
      for (let b = a + 1; b < cajas.length; b++) {
        const c = cajas[a],
          d = cajas[b];
        expect(c.x < d.x + d.w && c.x + c.w > d.x && c.y < d.y + d.h && c.y + c.h > d.y).toBe(false);
      }
    await comp.locator('summary').tap();
    const detalle = app.locator('[data-slot=abrir-detalle-movil]');
    await detalle.tap();
    const hoja = page.locator('[data-slot=explorador-detalle]');
    await expect(hoja).toBeVisible();
    await expect(hoja.getByRole('heading', { name: 'Movimientos del detalle' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(hoja).toBeHidden();
    await expect(detalle).toBeFocused();
    // El cierre de la hoja conserva el foco y el desplazamiento. Auditar el control
    // en su posición alcanzable evita medir el fragmento que queda fuera del viewport.
    await agregar.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'center' }));
    const accesible = await agregar.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const centro = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
      return { width: rect.width, height: rect.height, hit: el.contains(centro) };
    });
    expect(accesible.width).toBeGreaterThanOrEqual(44);
    expect(accesible.height).toBeGreaterThanOrEqual(44);
    expect(accesible.hit).toBe(true);
    const axe = await analizarAxe(page);
    expect(axe.filter((a) => ['critical', 'serious'].includes(a.impacto ?? ''))).toEqual([]);
    const o = await desbordeHorizontal(page);
    expect(o.scroll - o.vista).toBeLessThanOrEqual(1);
  });
}
