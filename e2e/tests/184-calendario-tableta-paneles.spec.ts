import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { expect, test, type Locator } from '../support/fixtures';
import { nombres } from '../support/semilla';
import { hoy } from '../support/tablero';
import { ir } from '../support/ui';

const anchoAislado = JSON.stringify({ normal: 900, amplio: 1100 });
const fechaEnMes = (atras: number, dia: number) => {
  const [anio, mes] = hoy().split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 1 + atras, dia, 12)).toISOString().slice(0, 10);
};
const rutaDelDia = (fecha: string) => 'calendar?vista=day&fecha=' + fecha;

async function verificarInspector(panel: Locator, width: number, height: number, maxAncho: number) {
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute('data-compacto-tableta', '');
  await expect(panel.getByRole('separator')).toHaveCount(0);
  await expect
    .poll(async () => {
      const caja = (await panel.boundingBox())!;
      return (
        caja.width <= maxAncho + 1 &&
        caja.width >= 320 &&
        caja.height <= height + 1 &&
        caja.x >= -1 &&
        caja.x + caja.width <= width + 1 &&
        caja.y >= -1
      );
    })
    .toBe(true);
  await expect.poll(() => panel.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await expect.poll(() => panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
}

for (const [width, height, orientacion] of [
  [768, 1024, 'vertical'],
  [1024, 768, 'horizontal'],
] as const) {
  test.describe('Calendario en Tableta ' + orientacion, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test.beforeEach(async ({ page }) => {
      test.setTimeout(35_000);
      test.skip(
        !/^finanzas_e2e_calendario_panel_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
          new URL(apiUrl).hostname !== 'localhost',
        'Solo base sintética aislada',
      );
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript((valor) => localStorage.setItem('fin.panel.anchos', valor), anchoAislado);
    });

    test('Pendientes abre el inspector acotado y Registrar abono mantiene el día', async ({ page, vigilancia }) => {
      const hoyIso = hoy();
      const fecha = fechaEnMes(Number(hoyIso.slice(-2)) > 10 ? 1 : 0, 10);
      await ir(page, rutaDelDia(fecha));
      await expect(page.locator('[data-slot=calendario-tableta]')).toHaveAttribute('data-orientacion', orientacion);
      const dia = page.locator('[data-slot=calendario-tableta] [data-slot=dia-elegido]');
      const titulo = (await dia.locator('h2').textContent()) ?? '';
      const tarjetaDelDia = dia
        .locator('[data-slot=compromisos-del-dia]')
        .getByRole('button', { name: /Visa Oro/i })
        .first();
      const agenda = page
        .locator('[data-tour=calendario-proximos],[data-tour=calendario-pendientes]')
        .getByRole('button', { name: /Pago de Visa Oro/i })
        .first();
      const tarjeta = (await tarjetaDelDia.isVisible()) ? tarjetaDelDia : agenda;
      const marca = vigilancia.marca();
      await tarjeta.click();
      const panel = page.locator('[data-superficie=inspector]');
      await verificarInspector(panel, width, height, width === 768 ? 369 : 417);
      const antes = (await panel.boundingBox())!.width;
      await panel.getByRole('button', { name: 'Registrar abono' }).click();
      await expect(panel.locator('[data-tour=abono-monto]')).toBeVisible();
      expect(Math.abs((await panel.boundingBox())!.width - antes)).toBeLessThanOrEqual(1);
      await expect.poll(() => panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      await panel.getByRole('button', { name: 'Volver', exact: true }).click();
      await expect(panel.getByRole('button', { name: 'Registrar abono' })).toBeFocused();
      await panel.getByRole('button', { name: 'Cerrar panel', exact: true }).click();
      await expect(panel).toHaveCount(0);
      await expect(dia.locator('h2')).toHaveText(titulo);
      await expect(page).toHaveURL(new RegExp('/calendar'));
      await expect(tarjeta).toBeFocused();
      expect(vigilancia.exitosasDesde(marca, /(?:cards|payments|transactions|loans)/)).toHaveLength(0);
      expect(await page.evaluate(() => localStorage.getItem('fin.panel.anchos'))).toBe(anchoAislado);
    });

    test('Cuota pendiente abre la ficha compartida y Registrar pago abre la hoja de Tableta', async ({
      apiComo,
      page,
      semilla,
      vigilancia,
    }) => {
      const api = await apiComo('superadmin');
      const fecha = fechaEnMes(0, 12);
      const abierta = fechaEnMes(-1, 12);
      await api.exigir('POST', '/api/v1/loans', {
        date: abierta,
        direction: 2,
        counterparty: semilla.catalogos.persona,
        amount: { amount: '180000', currency: 'COP' },
        monthlyRate: 0.02,
        termMonths: 3,
        product: 0,
        borrowedCard: true,
        borrowedCardName: 'Tarjeta de prueba',
        description: 'Préstamo local ' + identificadorDeCorrida + orientacion,
        idempotencyKey: 'cuota-calendario-' + identificadorDeCorrida + orientacion,
      });
      await ir(page, rutaDelDia(fecha));
      const dia = page.locator('[data-slot=calendario-tableta] [data-slot=dia-elegido]');
      const titulo = (await dia.locator('h2').textContent()) ?? '';
      const cuota = dia
        .locator('[data-slot=compromisos-del-dia]')
        .getByRole('button', { name: /Cuota.*Pr.stamo local/i })
        .first();
      const marca = vigilancia.marca();
      await cuota.click();
      const ficha = page
        .locator('[data-superficie=inspector]')
        .filter({ has: page.locator('[data-slot=calendar-installment-detail]') });
      await verificarInspector(ficha, width, height, width === 768 ? 369 : 417);
      await ficha.getByRole('button', { name: 'Registrar pago' }).click();
      const pago = page
        .locator('[data-superficie=hoja]')
        .filter({ has: page.getByRole('heading', { name: /Abonar a Laura/ }) });
      await expect(pago).toBeVisible();
      await expect(pago).toHaveAttribute('data-side', orientacion === 'vertical' ? 'bottom' : 'right');
      await expect
        .poll(async () => {
          const caja = (await pago.boundingBox())!;
          return (
            caja.x >= -1 &&
            caja.y >= -1 &&
            caja.height <= height + 1 &&
            caja.width <= (orientacion === 'vertical' ? width : 520) + 1 &&
            caja.x + caja.width <= width + 1
          );
        })
        .toBe(true);
      const cuerpo = pago.locator('[data-slot=cuerpo-de-hoja]');
      await expect.poll(() => cuerpo.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      await expect(pago.locator('[data-tour=form-abono-guardar]')).toBeAttached();
      await pago.getByRole('button', { name: 'Cancelar', exact: true }).click();
      await expect(pago).toHaveCount(0);
      await expect(dia.locator('h2')).toHaveText(titulo);
      await expect(page).toHaveURL(new RegExp('/calendar'));
      expect(vigilancia.exitosasDesde(marca, /(?:cards|payments|transactions|loans)/)).toHaveLength(0);
    });
  });
}
