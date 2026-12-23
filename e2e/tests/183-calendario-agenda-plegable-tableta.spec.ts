import { readFileSync } from 'node:fs';
import { apiUrl } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { hoy } from '../support/tablero';
import { ir } from '../support/ui';

const fuenteAxe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

for (const [width, height, orientacion] of [
  [768, 1024, 'vertical'],
  [1024, 768, 'horizontal'],
] as const) {
  test.describe('Calendario Tableta ' + orientacion, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });

    test('pliega Pendientes y Próximos sin alterar el mes ni el día seleccionado', async ({
      page,
      apiComo,
      semilla,
    }) => {
      test.skip(
        !/^finanzas_e2e_cal_piego_\d+$/.test(process.env.E2E_DB_NAME ?? '') || new URL(apiUrl).hostname !== 'localhost',
        'Usa solo datos sintéticos en una base local aislada',
      );
      const api = await apiComo('superadmin');
      const base = new Date(hoy() + 'T12:00:00Z').getTime();
      for (const dias of [-1, 1]) {
        await api.exigir('POST', '/api/v1/recurrences', {
          name: 'Tableta ' + orientacion + (dias < 0 ? ' pendiente' : ' próxima'),
          movementTemplate: 2,
          amount: { amount: '23000', currency: 'COP' },
          target: { account: semilla.cuentas.ahorros },
          schedule: {
            frequency: 1,
            interval: 1,
            start: new Date(base + dias * 86400000).toISOString().slice(0, 10),
            end: null,
            dayOfMonth: null,
            dayOfWeek: null,
          },
        });
      }

      await ir(page, 'calendar?vista=month');
      const tableta = page.locator('[data-slot=calendario-tableta]');
      await expect(tableta).toHaveAttribute('data-orientacion', orientacion);
      const mes = tableta.locator('[data-slot=calendario-tableta-mes]');
      const diasDelMes = mes.locator('[data-slot=calendar-day]');
      await expect(diasDelMes.first()).toBeVisible();
      const cantidadDeDias = await diasDelMes.count();
      expect(cantidadDeDias).toBeGreaterThanOrEqual(35);
      const anchoDelMes = (await mes.boundingBox())!.width;
      const diaElegido = tableta.locator('[data-slot=dia-elegido]');
      await expect(diaElegido.getByRole('heading', { level: 2 })).toBeVisible();
      const tituloOriginal = await diaElegido.getByRole('heading', { level: 2 }).innerText();

      for (const nombre of ['pendientes', 'proximos']) {
        const id = 'calendario-' + nombre + '-contenido';
        const boton = tableta.locator('button[aria-controls="' + id + '"]');
        const detalle = tableta.locator('#' + id);
        await expect(boton).toHaveAttribute('aria-expanded', 'true');
        const entrada = detalle.locator('[data-slot=agenda-item]').first();
        await expect(entrada).toBeVisible();

        await boton.tap();
        await expect(boton).toHaveAttribute('aria-expanded', 'false');
        await expect(detalle).toBeHidden();
        await expect(diasDelMes).toHaveCount(cantidadDeDias);
        await expect(diaElegido.getByRole('heading', { level: 2 })).toHaveText(tituloOriginal, { useInnerText: true });
        expect(Math.abs((await mes.boundingBox())!.width - anchoDelMes)).toBeLessThanOrEqual(1);

        await boton.focus();
        await boton.press('Enter');
        await expect(boton).toHaveAttribute('aria-expanded', 'true');
        await expect(entrada).toBeVisible();
      }
      await expect(tableta.locator('[data-slot=proximo-dia]')).toHaveCount(7);
    });

    test('smoke Axe del calendario en tema claro', async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'light' });
      await ir(page, 'calendar?vista=month');
      const tableta = page.locator('[data-slot=calendario-tableta]');
      await expect(tableta).toHaveAttribute('data-orientacion', orientacion);
      await expect(tableta.locator('[data-slot=calendario-tableta-mes]')).toBeVisible();
      await expect(tableta.locator('button[aria-controls=calendario-proximos-contenido]')).toBeVisible();
      await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
      await page.evaluate(fuenteAxe);
      const contraste = await tableta.evaluate(async (calendario) => {
        const analisis = await (window as any).axe.run(calendario, {
          runOnly: { type: 'rule', values: ['color-contrast'] },
        });
        return analisis.violations.flatMap((violacion: any) =>
          violacion.nodes.map((nodo: any) => ({
            elemento: nodo.target.join(' '),
            umbral: nodo.failureSummary,
          })),
        );
      });
      expect(contraste).toEqual([]);
    });

    test('mantiene día y semana completos, mes y año', async ({ page }) => {
      for (const [vista, slot, cantidad] of [
        ['day', 'calendar-hour', 24],
        ['week', 'calendar-hour', 168],
        ['month', 'calendario-tableta-mes', 1],
        ['year', 'calendar-month', 12],
      ] as const) {
        await ir(page, 'calendar?vista=' + vista);
        const tableta = page.locator('[data-slot=calendario-tableta]');
        await expect(tableta).toHaveAttribute('data-orientacion', orientacion);
        const celdas = tableta.locator('[data-slot=' + slot + ']');
        await expect(celdas).toHaveCount(cantidad);
        if (slot === 'calendar-hour') {
          const ultima = celdas.last();
          await expect(ultima).toHaveAttribute('data-hora', '23');
          await ultima.scrollIntoViewIfNeeded();
          await expect(ultima).toBeInViewport();
        }
      }
    });
  });
}
