import type { Page } from '@playwright/test';
import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { nombres } from '../support/semilla';
import { buscarMovimientos, elegir, guardarMovimientoCompacto, ir } from '../support/ui';

async function abrirGasto(page: Page) {
  await page.locator('[data-tour=nuevo-movimiento]').click();
  const form = page.locator('[data-slot=formulario-de-movimiento]');
  const hoja = page.locator('[data-superficie]').filter({ has: form });
  await expect(form).toBeVisible();
  await hoja.getByRole('tab', { name: 'Gasto', exact: true }).click();
  return hoja;
}

async function leerCompra(page: Page, descripcion: string) {
  const encontrados = await buscarMovimientos(page, descripcion);
  return encontrados.find((movimiento) => movimiento.description === descripcion);
}

function proximoCorte(fecha: string, dia: number): string {
  const [anio, mes, diaDeCompra] = fecha.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(anio, diaDeCompra > dia ? mes : mes - 1, dia)).toISOString().slice(0, 10);
}

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Condiciones de compra a cuotas en Tableta ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test('Diferidas → Sin interés: al cambiar 5 a 7 cuotas no reaparece ni se guarda tasa', async ({
      page,
      vigilancia,
    }) => {
      await ir(page, 'movements');
      const form = await abrirGasto(page);
      await elegir(form, 'Cuenta o tarjeta', nombres.tarjeta);
      const selector = form.locator('[data-tour=form-tipo-compra]');
      const cuotas = form.locator('input[name=installmentTotal]');
      const tasa = form.locator('input[name=installmentRate]');
      await elegir(selector, 'Tipo de compra', /diferid/i);
      await cuotas.fill('1');
      await expect(tasa).toHaveCount(0);
      await cuotas.fill('5');
      await expect(tasa).toBeVisible();
      await expect(form.locator('[data-tour=form-tasa-cuotas]')).toContainText('Tasa mensual (%)');
      await expect(tasa).toHaveAccessibleName('Tasa mensual de las cuotas (%)');
      await tasa.fill('2.5');
      await elegir(selector, 'Tipo de compra', /sin intereses/i);
      await expect(tasa).toHaveCount(0);
      await cuotas.fill('7');
      await expect(tasa).toHaveCount(0);
      const descripcion = 'Cuotas sin interés ' + width + ' ' + identificadorDeCorrida;
      await guardarMovimientoCompacto(page, vigilancia, { monto: 700_000, descripcion, categoria: nombres.mercado });
      await page.reload();
      await expect
        .poll(() => leerCompra(page, descripcion))
        .toMatchObject({
          description: descripcion,
          installments: 7,
          purchaseApr: 0,
          cardBucket: 17,
          amount: { base: { amount: '700000' } },
        });
    });

    test('una cuota toma la tasa configurada y guarda el ajuste de la tarjeta', async ({ page, vigilancia }) => {
      await ir(page, 'movements');
      const form = await abrirGasto(page);
      const nombre = 'Tarjeta con interés a una cuota ' + width + ' ' + identificadorDeCorrida;
      await form.getByRole('button', { name: 'Nueva cuenta', exact: true }).click();
      const alta = page.locator('[data-slot=cuenta-al-vuelo-flotante]');
      await elegir(alta, 'Tipo de cuenta', /Crédito/);
      await alta.locator('input[name="cuenta.name"]').fill(nombre);
      await alta.locator('input[name="cuenta.lastFour"]').fill('5550');
      await alta.locator('input[name="cuenta.limit"]').fill('2000000');
      await alta.locator('input[name="cuenta.cutDay"]').fill('20');
      await alta.locator('input[name="cuenta.dueDay"]').fill('5');
      await alta.locator('input[name="cuenta.monthlyRate"]').fill('2');
      const interes = alta.getByRole('checkbox', { name: 'Genera interés a una cuota' });
      await expect(interes).not.toBeChecked();
      await interes.click();
      await expect(interes).toBeChecked();
      await alta.locator('button[type=submit]').click();
      await expect(form.locator('[data-slot=select-trigger][aria-label^="Cuenta o tarjeta"]')).toContainText(nombre);
      const respuesta = await page.request.get(apiUrl + '/api/v1/cards');
      expect(respuesta.ok()).toBe(true);
      const tarjetas = (await respuesta.json()) as Array<{
        id: string;
        name: string;
        terms: { chargesInterestOnSingleInstallment?: boolean };
      }>;
      const tarjeta = tarjetas.find((t) => t.name === nombre);
      expect(tarjeta?.terms.chargesInterestOnSingleInstallment).toBe(true);
      await elegir(form.locator('[data-tour=form-tipo-compra]'), 'Tipo de compra', /a una cuota/i);
      await expect(form.locator('input[name=installmentTotal]')).toHaveCount(0);
      await expect(form.locator('input[name=installmentRate]')).toHaveCount(0);
      const descripcion = 'Interés a una cuota ' + width + ' ' + identificadorDeCorrida;
      await guardarMovimientoCompacto(page, vigilancia, { monto: 400_000, descripcion, categoria: nombres.mercado });
      await page.reload();
      await expect
        .poll(() => leerCompra(page, descripcion))
        .toMatchObject({
          description: descripcion,
          installments: 1,
          purchaseApr: 26.824,
          cardBucket: 5,
        });
      const compra = await leerCompra(page, descripcion);
      const fecha = compra?.date;
      expect(fecha).toBeTruthy();
      const estado = await page.request.get(apiUrl + '/api/v1/cards/' + tarjeta!.id + '/status', {
        params: { asOf: proximoCorte(fecha!, 20) },
      });
      expect(estado.ok()).toBe(true);
      const proyeccion = (await estado.json()) as { minimumPayment: { amount: string } };
      expect(Number(proyeccion.minimumPayment.amount)).toBeCloseTo(408_000, 0);
    });

    test('Avance conserva la tasa mensual compacta y alineada con las cuotas', async ({ page }) => {
      await ir(page, 'movements');
      const form = await abrirGasto(page);
      await elegir(form.locator('[data-tour=form-operacion]'), 'Tipo', /avance/i);
      const origen = form.locator('fin-select[name=accountId] [data-slot=select-trigger]');
      const etiqueta = (await origen.getAttribute('aria-label'))?.split(':')[0] ?? 'Tarjeta';
      await elegir(form, etiqueta, nombres.tarjeta);
      const cuotas = form.locator('input[name=installmentTotal]');
      await cuotas.fill('5');
      const tasa = form.locator('input[name=installmentRate]');
      await expect(tasa).toHaveAccessibleName('Tasa mensual de las cuotas (%)');
      await expect(form.locator('[data-tour=form-tasa-cuotas]')).toContainText('Tasa mensual (%)');
      const rectCuotas = (await cuotas.boundingBox())!;
      const rectTasa = (await tasa.boundingBox())!;
      expect(Math.abs(rectCuotas.y - rectTasa.y)).toBeLessThan(2);
    });
  });
}
