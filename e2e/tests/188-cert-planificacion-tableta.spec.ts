import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { apiUrl, identificadorDeCorrida, webUrl } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { comprobarProhibido, configurarLimitado, iniciarApiComo, paginaComo } from '../support/roles';
import { ir } from '../support/ui';
import type { Locator, Page } from '@playwright/test';

const permitida = () => [apiUrl, webUrl].every((url) => new URL(url).hostname === 'localhost');
const axePath = createRequire(resolve('package.json')).resolve('axe-core/axe.min.js');

const seccion = (vista: Locator, nombre: string) =>
  vista
    .getByRole('button', { name: nombre, exact: true })
    .or(vista.getByRole('tab', { name: nombre, exact: true }))
    .click();

for (const [width, height, orientacion] of [
  [768, 1024, 'vertical'],
  [1024, 768, 'horizontal'],
] as const) {
  test.describe('Certificación Planificación Tableta ' + orientacion, () => {
    test.use({ viewport: { width, height }, hasTouch: true });
    test.beforeEach(() => test.skip(!permitida(), 'Solo contra API y web locales'));

    async function entrarCompra(page: Page) {
      await page.setViewportSize({ width, height });
      await ir(page, 'planning');
      const bienvenida = page.getByRole('dialog', { name: 'Bienvenido a Finanzas' });
      if (await bienvenida.isVisible()) await bienvenida.getByRole('button', { name: 'Entendido' }).click();
      const vista = page.locator('app-planning-tableta');
      await expect(vista).toBeVisible();
      await seccion(vista, 'Simulador');
      await vista.getByRole('tab', { name: 'Compra', exact: true }).click();
      await expect(vista.locator('[data-slot=parametros-compra]')).toBeVisible();
      return vista;
    }

    test('guarda la simulación y su meta, vuelve a consultarla y guarda cambios', async ({
      page,
      apiComo,
      vigilancia,
    }) => {
      const api = await apiComo('superadmin');
      const vista = await entrarCompra(page);
      const panel = vista.locator('[data-slot=parametros-compra]');
      const nombre = 'Plan Tableta ' + orientacion + ' ' + identificadorDeCorrida;
      const meta = 'Meta Tableta ' + orientacion;
      const monto = panel.locator('input[finMonto]').first();
      await panel.getByRole('textbox', { name: 'Qué vas a comprar' }).fill('Compra de prueba ' + orientacion);
      await monto.fill('2420000');
      await monto.blur();
      const metas = vista.locator('fin-metas-del-plan');
      await seccion(vista, 'Metas');
      await metas.getByRole('button', { name: 'Nueva meta' }).click();
      const hoja = page.locator('[data-slot=form-meta-ultra]');
      await hoja.getByRole('textbox', { name: 'Nombre de la meta' }).fill(meta);
      await hoja.getByRole('textbox', { name: 'Monto objetivo' }).fill('1000000');
      await hoja.getByRole('textbox', { name: 'Apartar al mes' }).fill('250000');
      await hoja.getByRole('textbox', { name: 'Apartar al mes' }).blur();
      await expect(hoja.getByRole('textbox', { name: 'Monto objetivo' })).toHaveValue('1.000.000');
      await expect(hoja.getByRole('textbox', { name: 'Apartar al mes' })).toHaveValue('250.000');
      await page.getByRole('button', { name: 'Guardar meta en el plan', exact: true }).click();
      await expect(metas.getByRole('button', { name: new RegExp(meta) }).first()).toBeVisible();

      await seccion(vista, 'Simulador');
      const salvarComo = vista.getByRole('button', { name: /^Guardar como/ });
      const popover = page.locator('[data-slot=guardar-plan-flotante]');
      await salvarComo.click();
      await popover.getByRole('textbox', { name: 'Nombre', exact: true }).fill(nombre + ' cancelado');
      await popover.getByRole('button', { name: 'Cancelar', exact: true }).click();
      await expect(popover).toBeHidden();
      await salvarComo.click();
      await popover.getByRole('textbox', { name: 'Nombre', exact: true }).fill(nombre);
      const crear = vigilancia.marca();
      await popover.getByRole('button', { name: 'Guardar', exact: true }).click();
      await expect.poll(() => vigilancia.exitosasDesde(crear, /^POST .*\/planning\/plans\/purchases$/).length).toBe(1);

      const ruta = '/api/v1/planning/plans/purchases';
      const planes = await api.exigir<Array<{ id: string; name: string }>>('GET', ruta);
      const persistido = planes.find((p) => p.name === nombre);
      expect(persistido).toBeDefined();
      expect(planes.some((p) => p.name === nombre + ' cancelado')).toBe(false);
      const destino = ruta + '/' + persistido!.id;
      const consultar = async () => {
        const plan = await api.exigir<{ layoutJson: string }>('GET', destino);
        return JSON.parse(plan.layoutJson);
      };
      expect(await consultar()).toMatchObject({
        compra: { monto: 2420000 },
        metasReparto: expect.arrayContaining([
          { id: expect.any(String), nombre: meta, destino: 'compra', objetivo: 1000000, aporte: 250000 },
        ]),
      });

      await page.reload({ waitUntil: 'domcontentloaded' });
      await entrarCompra(page);
      const selector = vista.getByRole('combobox', { name: /Mis planes/ });
      await selector.click();
      const lectura = vigilancia.marcaDeLecturas();
      await page.getByRole('option', { name: nombre, exact: true }).click();
      await expect.poll(() => vigilancia.lecturasDesde(lectura).some((p) => p === destino)).toBe(true);
      await expect(monto).toHaveValue(/2\D?420\D?000/);
      await seccion(vista, 'Metas');
      await metas
        .getByRole('button', { name: new RegExp(meta) })
        .first()
        .click();
      await expect(hoja.getByRole('textbox', { name: 'Monto objetivo' })).toHaveValue('1.000.000');
      await hoja.getByRole('textbox', { name: 'Monto objetivo' }).fill('2000000');
      await page.getByRole('dialog').getByRole('button', { name: 'Cancelar', exact: true }).click();
      await expect(hoja).toBeHidden();
      await seccion(vista, 'Simulador');
      await monto.fill('2870000');
      await monto.blur();
      const editar = vigilancia.marca();
      await vista.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
      await expect
        .poll(() => vigilancia.exitosasDesde(editar, /^(PUT|PATCH) .*\/planning\/plans\/purchases\//).length)
        .toBe(1);
      expect(await consultar()).toMatchObject({
        compra: { monto: 2870000 },
        metasReparto: expect.arrayContaining([expect.objectContaining({ nombre: meta, objetivo: 1000000 })]),
      });
      expect(vigilancia.exitosasDesde(crear, / \S*\/api\/v1\/movements(?:$|[/?])/)).toHaveLength(0);
    });

    test('el lector solo ve Compra y el servidor rechaza guardar', async ({ browser, apiComo }) => {
      const admin = await apiComo('superadmin');
      await configurarLimitado(admin, ['dashboard.ver', 'planificacion.ver', 'planificacion.compras.ver']);
      const api = await iniciarApiComo('limitado');
      const sesion = await api.exigir('GET', '/api/v1/session');
      expect(sesion.permissions).toContain('planificacion.compras.ver');
      expect(sesion.permissions).not.toContain('planificacion.planes.crear');
      expect(await api.exigir('GET', '/api/v1/planning/plans/purchases')).toEqual([]);
      await comprobarProhibido(api, 'POST', '/api/v1/planning/plans/purchases', {
        name: 'Operación de lector no autorizada',
        layoutJson: JSON.stringify({ version: 1 }),
      });
      const { page, cerrar } = await paginaComo(browser, 'limitado');
      try {
        const vista = await entrarCompra(page);
        const objetivos = vista.locator('[data-tour=planificacion-pestanas]');
        await expect(objetivos.getByRole('tab')).toHaveCount(1);
        await expect(vista.getByRole('combobox', { name: /Mis planes/ })).toBeVisible();
        await expect(vista.getByRole('button', { name: /Guardar como|Publicar plan/ })).toHaveCount(0);
      } finally {
        await cerrar();
      }
    });

    test('auditoría Axe y recorrido de la tira por teclado', async ({ page }, info) => {
      const vista = await entrarCompra(page);
      const nav = vista.locator('[data-slot=navegacion-principal-plan]');
      await expect(nav.getByRole('tab')).toHaveCount(7);
      await nav.getByRole('tab').first().focus();
      await nav.getByRole('tab').first().press('End');
      const ultima = nav.getByRole('tab').last();
      await expect(ultima).toBeFocused();
      expect(
        await ultima.evaluate((e) => {
          const rect = e.getBoundingClientRect();
          const padre = e.closest('[role=tablist]')!.getBoundingClientRect();
          return rect.left >= padre.left - 1 && rect.right <= padre.right + 1;
        }),
      ).toBe(true);
      await nav.locator('#brn-tabs-label-desviaciones').click();
      await page.evaluate(readFileSync(axePath, 'utf8'));
      const reporte = await page.evaluate(async () => {
        const axe = (window as any).axe;
        const { violations } = await axe.run('app-planning-tableta', {
          runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
        });
        return violations.map((f: any) => ({
          id: f.id,
          impact: f.impact,
          nodes: f.nodes.map((n: any) => ({ target: n.target, summary: n.failureSummary })),
        }));
      });
      await info.attach('axe-planificacion-' + orientacion, {
        body: JSON.stringify(reporte, null, 2),
        contentType: 'application/json',
      });
      expect(reporte.filter((f: { impact: string }) => ['serious', 'critical'].includes(f.impact))).toEqual([]);
    });
  });
}
