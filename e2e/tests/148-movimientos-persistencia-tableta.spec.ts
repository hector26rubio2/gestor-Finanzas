import type { Page } from '@playwright/test';
import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { nombres } from '../support/semilla';
import { buscarMovimientos, elegir, esperarMovimiento, guardarMovimientoCompacto, ir } from '../support/ui';

const lista = (page: Page) => page.locator('main tr:has([data-slot=abrir-fila-movimiento-tableta])');
async function aparece(page: Page, descripcion: string) {
  const buscar = page.locator('main input[type=search], main input[placeholder*="Buscar"]').first();
  await buscar.fill(descripcion);
  await buscar.press('Enter');
  await expect(lista(page).filter({ hasText: descripcion }).first()).toBeVisible();
}
async function abrir(page: Page, tipo: string) {
  await page.locator('[data-tour=nuevo-movimiento]').click({ timeout: 10000 });
  const formulario = page.locator('[data-slot=formulario-tableta]');
  await expect(formulario).toBeVisible();
  const tipoVisible = tipo === 'i' ? 'Ingreso' : 'Gasto';
  await page
    .locator('[data-superficie=hoja]')
    .filter({ has: formulario })
    .getByRole('tab', { name: tipoVisible, exact: true })
    .tap({ timeout: 10000 });
  if (tipo === 't')
    await elegir(formulario.locator('[data-tour=form-operacion]'), 'Tipo', /Transferencia a otra cuenta/);
  return page.locator('[data-superficie=hoja]').filter({ has: formulario });
}

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Persistencia de Movimientos en Tableta ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    for (const caso of ['ingreso', 'transferencia', 'tarjeta', 'cuenta creada', 'editar gasto'] as const) {
      test(caso + ' se guarda y permanece despues de recargar', async ({ page, vigilancia }) => {
        const descripcion = 'E2E Tableta ' + caso + ' ' + width + ' ' + identificadorDeCorrida;
        const monto = 21_000;
        await ir(page, 'movements');
        const formulario = await abrir(page, caso === 'ingreso' ? 'i' : caso === 'transferencia' ? 't' : 'g');
        let referencia: string | undefined;
        if (caso === 'transferencia') {
          await elegir(formulario, 'Cuenta destino', nombres.corriente);
          const cuentas = await (await page.request.get(apiUrl + '/api/v1/accounts')).json();
          referencia = cuentas.find((c: { id: string; name: string }) => c.name === nombres.corriente)?.id;
          expect(referencia).toBeTruthy();
        } else if (caso === 'tarjeta') {
          await elegir(formulario, 'Cuenta o tarjeta', nombres.tarjeta);
          const plazo = formulario.locator('input[name=termMonths]');
          if (await plazo.isVisible()) await plazo.fill('3');
          const tarjetas = await (await page.request.get(apiUrl + '/api/v1/cards')).json();
          referencia = tarjetas.find((c: { id: string; name: string }) => c.name === nombres.tarjeta)?.id;
          expect(referencia).toBeTruthy();
        } else if (caso === 'cuenta creada') {
          const nombre = 'Ahorros prueba Tableta ' + width + ' ' + identificadorDeCorrida;
          await formulario.getByRole('button', { name: 'Nueva cuenta', exact: true }).click();
          const alta = page.locator('[data-slot=cuenta-al-vuelo-flotante]');
          await expect(alta.locator('input[name="cuenta.name"]')).toBeVisible();
          await elegir(alta, 'Tipo de cuenta', /Ahorros/);
          await alta.locator('input[name="cuenta.name"]').fill(nombre);
          await alta.locator('input[name="cuenta.lastFour"]').fill('5512');
          const marca = vigilancia.marca();
          await alta.locator('button[type=submit]').click();
          await expect.poll(() => vigilancia.exitosasDesde(marca, /POST .*accounts/).length).toBeGreaterThan(0);
          await expect(formulario.locator('[data-slot=select-trigger][aria-label^="Cuenta o tarjeta"]')).toContainText(
            nombre,
          );
          const cuentas = await (await page.request.get(apiUrl + '/api/v1/accounts')).json();
          referencia = cuentas.find((c: { id: string; name: string }) => c.name === nombre)?.id;
          expect(referencia).toBeTruthy();
        }
        await guardarMovimientoCompacto(page, vigilancia, {
          monto,
          descripcion,
          categoria: caso === 'transferencia' ? undefined : caso === 'ingreso' ? nombres.salario : nombres.mercado,
        });
        await esperarMovimiento(page, descripcion, monto);
        await aparece(page, descripcion);

        if (caso === 'editar gasto') {
          await lista(page).filter({ hasText: descripcion }).first().click();
          const detalle = page
            .locator('[data-slot=panel-lateral], [data-slot=zona-detalle]')
            .filter({ has: page.locator('app-movimientos-detalle') });
          await expect(detalle).toBeVisible();
          await detalle
            .locator('[data-slot=acciones-del-detalle]')
            .getByRole('button', { name: /Reclasificar|Editar/ })
            .first()
            .click({ timeout: 10000 });
          const editando = page
            .locator('[data-superficie=hoja]')
            .filter({ has: page.locator('[data-slot=formulario-tableta]') });
          const editor = editando.locator('input[name=description]');
          await expect(editor).toBeVisible();
          const editada = descripcion + ' editado';
          await editor.fill(editada);
          await editando.locator('button[type=submit]').click();
          await expect(editor).toBeHidden();
          await page.reload();
          await esperarMovimiento(page, editada, monto);
          await aparece(page, editada);
          return;
        }
        await page.reload();
        await esperarMovimiento(page, descripcion, monto);
        await aparece(page, descripcion);
        if (referencia) {
          await expect
            .poll(async () =>
              (await buscarMovimientos(page, descripcion)).some((m) =>
                Object.values(m.links ?? {}).includes(referencia!),
              ),
            )
            .toBe(true);
        }
      });
    }
  });
}
