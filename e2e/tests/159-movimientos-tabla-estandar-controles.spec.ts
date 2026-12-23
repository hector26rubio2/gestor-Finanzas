import { apiUrl, webUrl } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { hoy } from '../support/tablero';
import { ir } from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Tabla estándar de Movimientos ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
    test('con Pendientes y los días abiertos, los controles de la tabla no se desplazan', async ({
      page,
      apiComo,
      semilla,
    }) => {
      expect(process.env.E2E_DB_NAME).toMatch(/^finanzas_e2e_mov_pie_\d+$/);
      for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
      const api = await apiComo('superadmin');
      await api.exigir('POST', '/api/v1/recurrences', {
        name: 'Pendiente ficticio para pie',
        movementTemplate: 2,
        amount: { amount: '20000', currency: 'COP' },
        target: { account: semilla.cuentas.ahorros },
        schedule: { frequency: 1, interval: 1, start: hoy(), end: null, dayOfMonth: null, dayOfWeek: null },
      });
      for (let i = 0; i < 14; i++) {
        await api.exigir('POST', '/api/v1/movements', {
          date: hoy(),
          kind: 2,
          effect: 2,
          flow: 2,
          description: 'Fila ficticia para pie ' + i,
          amount: { amount: '6500', currency: 'COP' },
          links: { account: semilla.cuentas.ahorros, category: semilla.catalogos.mercado },
          idempotencyKey: 'mov-pie-' + width + '-' + i,
        });
      }
      await ir(page, 'movements?periodo=' + hoy().slice(0, 7));
      const area = page.locator('[data-slot=tabla-movimientos-estandar]');
      const scroll = area.getByTestId('table-scroll');
      const pie = area.locator('footer');
      const pendientes = page.locator('[data-slot=movimientos-compromisos] [data-slot=compromisos-alternar]');
      await expect(pendientes).toHaveAttribute('aria-expanded', 'true');
      const alternar = page.getByRole('button', { name: 'Agrupar por día', exact: true });
      await expect(alternar).toHaveCount(0);
      const plegar = page.getByRole('button', { name: 'Colapsar todos los días', exact: true });
      await expect(plegar).toBeVisible();
      await expect.poll(() => scroll.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(50);
      const medir = () =>
        pie.evaluate((pie) => {
          const nodos = [
            pie,
            ...Array.from(
              (function* () {
                let e = pie.parentElement;
                while (e) {
                  yield e;
                  e = e.parentElement;
                }
              })(),
            ),
          ];
          return {
            scroll: scrollY,
            niveles: nodos.map((e) => {
              const r = e.getBoundingClientRect(),
                c = getComputedStyle(e);
              return [
                e.tagName,
                e.getAttribute('data-slot'),
                +r.top.toFixed(1),
                +r.bottom.toFixed(1),
                c.height,
                c.minHeight,
                c.flex,
                c.overflowY,
              ];
            }),
          };
        });
      const abierto = await medir();
      const marco = (await pie.boundingBox())!;
      if (width === 1024) {
        const altoConPendientes = (await scroll.boundingBox())!.height;
        await pendientes.tap();
        await expect(pendientes).toHaveAttribute('aria-expanded', 'false');
        expect((await pie.boundingBox())!.y, JSON.stringify({ abierto, actual: await medir() })).toBeCloseTo(
          marco.y,
          0,
        );
        expect((await scroll.boundingBox())!.height).toBeGreaterThan(altoConPendientes + 25);
        await pendientes.tap();
        await expect(pendientes).toHaveAttribute('aria-expanded', 'true');
        expect((await pie.boundingBox())!.y, JSON.stringify({ abierto, actual: await medir() })).toBeCloseTo(
          marco.y,
          0,
        );
      }
      expect(marco.y + marco.height, JSON.stringify(marco)).toBeLessThanOrEqual(height + 1);
      await scroll.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
      });
      expect(await scroll.evaluate((el) => el.scrollTop)).toBeGreaterThan(50);
      const cabecera = await scroll.evaluate((el) => {
        const head = el.querySelector('thead')!;
        const th = head.querySelector('th')!;
        const caja = th.getBoundingClientRect();
        const encima = document.elementFromPoint(caja.left + Math.min(20, caja.width / 2), caja.top + 2);
        return {
          opaca: !['transparent', 'rgba(0, 0, 0, 0)'].includes(getComputedStyle(head).backgroundColor),
          fija: Math.abs(caja.top - el.getBoundingClientRect().top) <= 1,
          encima: !!encima && head.contains(encima),
        };
      });
      expect(cabecera).toEqual({ opaca: true, fija: true, encima: true });
      expect((await pie.boundingBox())!.y, JSON.stringify({ abierto, actual: await medir() })).toBeCloseTo(marco.y, 0);
      const columnas = pie.locator('[data-tour=tabla-columnas]');
      await expect(columnas).toBeInViewport({ ratio: 0.99 });
      await columnas.tap();
      const estado = page.getByRole('menuitemcheckbox', { name: 'Estado', exact: true });
      await expect(estado).toHaveAttribute('aria-checked', 'true');
      await expect(page.getByRole('menuitemcheckbox', { name: 'Descripción', exact: true })).toHaveCount(0);
      await estado.tap();
      await expect(area.getByRole('columnheader', { name: 'Estado', exact: true })).toHaveCount(0);
    });
  });
}
