import { type Locator } from '@playwright/test';
import { expect, test } from '../support/fixtures';
import { elegir, ir } from '../support/ui';
import { nombres } from '../support/semilla';

async function mismaFila(izquierda: Locator, derecha: Locator): Promise<void> {
  await expect(izquierda).toBeVisible();
  await expect(derecha).toBeVisible();
  const a = await izquierda.boundingBox();
  const b = await derecha.boundingBox();
  expect(a).not.toBeNull();
  expect(b).not.toBeNull();
  expect(Math.abs(a!.y + a!.height / 2 - b!.y - b!.height / 2)).toBeLessThan(21);
  expect(a!.x + a!.width).toBeLessThanOrEqual(b!.x + 1);
}

for (const [width, height, anchoHoja] of [
  [768, 1024, undefined],
  [1024, 768, undefined],
  [1024, 768, 520],
] as const) {
  test.describe('Operaciones compactas en Tableta ' + width + (anchoHoja ? ' con hoja de ' + anchoHoja : ''), () => {
    async function limitarHoja(hoja: Locator): Promise<void> {
      if (anchoHoja) {
        await hoja.evaluate(
          (elemento, ancho) => elemento.style.setProperty('width', ancho + 'px', 'important'),
          anchoHoja,
        );
        await expect.poll(async () => Math.abs((await hoja.boundingBox())!.width - anchoHoja)).toBeLessThan(1);
      }
    }
    test.use({ viewport: { width, height }, hasTouch: true });
    test.describe.configure({ timeout: 25_000 });

    test('Compra mantiene el pie y la hoja crece cuando aumenta el contenido', async ({ page }) => {
      test.skip(!!anchoHoja, 'Compra se apila en hoja estrecha; las variantes compactas conservan los pares.');
      await ir(page, 'movements');
      await page.locator('[data-tour=nuevo-movimiento]').click({ timeout: 10_000 });
      const formulario = page.locator('[data-slot=formulario-de-movimiento]');
      const hoja = page.locator('[data-superficie]').filter({ has: formulario });
      await expect(formulario).toBeVisible();
      await limitarHoja(hoja);
      await hoja.getByRole('tab', { name: 'Gasto', exact: true }).tap();
      const tipo = formulario.locator('[data-tour=form-operacion]');
      await elegir(tipo, 'Tipo', /Compra o pago/);
      await mismaFila(
        formulario.locator('[data-tour=form-monto] [data-slot=monto-destacado]'),
        formulario.locator('[data-tour=form-descripcion] input'),
      );
      await elegir(formulario.locator('[data-tour=form-cuenta]'), 'Cuenta o tarjeta', nombres.tarjeta);
      await elegir(formulario.locator('[data-tour=form-tipo-compra]'), 'Tipo de compra', /Diferidas/i);
      await expect(formulario.locator('[data-tour=form-cuotas] input')).toBeVisible();
      const guardar = hoja.getByRole('button', { name: /Guardar movimiento/ });
      await expect(guardar).toBeInViewport();
      await elegir(tipo, 'Tipo', /Transferencia a otra cuenta/);
      const corta = (await hoja.boundingBox())!.height;
      await hoja.getByRole('tab', { name: 'Ingreso', exact: true }).tap();
      await elegir(tipo, 'Tipo', /Crédito de una entidad/);
      await expect(formulario.locator('[data-tour=form-tasa-mora] input')).toBeVisible();
      const larga = (await hoja.boundingBox())!.height;
      expect(larga).toBeGreaterThan(corta + 12);
      expect(larga).toBeLessThanOrEqual(height);
      await expect(guardar).toBeInViewport();
    });

    test('Ingreso crédito alinea tasa, mora y su ayuda', async ({ page }) => {
      await ir(page, 'movements');
      await page.locator('[data-tour=nuevo-movimiento]').click({ timeout: 10_000 });
      const formulario = page.locator('[data-slot=formulario-de-movimiento]');
      const hoja = page.locator('[data-superficie]').filter({ has: formulario });
      await expect(formulario).toBeVisible();
      await limitarHoja(hoja);
      await hoja.getByRole('tab', { name: 'Ingreso', exact: true }).tap();
      await elegir(formulario.locator('[data-tour=form-operacion]'), 'Tipo', /Crédito de una entidad/);
      const tasa = formulario.locator('[data-tour=form-tasa] input');
      const mora = formulario.locator('[data-tour=form-tasa-mora] input');
      await mismaFila(tasa, mora);
      const posiciones = await formulario.evaluate((contenedor) => {
        const caja = (s: string) => contenedor.querySelector(s)!.getBoundingClientRect();
        const ayuda = caja('[data-slot=ayuda-mora]');
        const campo = caja('[data-tour=form-tasa-mora] label');
        const mensual = caja('[data-tour=form-tasa] label');
        const plazo = caja('[data-tour=form-plazo] label');
        return {
          ayudaX: ayuda.x,
          ayudaY: ayuda.y,
          campoX: campo.x,
          campoY: campo.y,
          campoFin: campo.bottom,
          mensualFin: mensual.right,
          plazoY: plazo.y,
        };
      });
      expect(posiciones.ayudaX).toBeGreaterThanOrEqual(Math.max(posiciones.campoX - 1, posiciones.mensualFin));
      expect(posiciones.ayudaY).toBeGreaterThanOrEqual(posiciones.campoFin);
      expect(posiciones.plazoY).toBeGreaterThan(posiciones.campoY);
    });

    test('Ingreso transferencia coloca Cuenta y quién transfirió en la misma fila', async ({ page }) => {
      await ir(page, 'movements');
      await page.locator('[data-tour=nuevo-movimiento]').click({ timeout: 10_000 });
      const formulario = page.locator('[data-slot=formulario-de-movimiento]');
      const hoja = page.locator('[data-superficie]').filter({ has: formulario });
      await expect(formulario).toBeVisible();
      await limitarHoja(hoja);
      await hoja.getByRole('tab', { name: 'Ingreso', exact: true }).tap();
      await elegir(formulario.locator('[data-tour=form-operacion]'), 'Tipo', /Transferencia que me hicieron/);
      await mismaFila(
        formulario.locator('[data-tour=form-cuenta] [data-slot=select-trigger]'),
        formulario.locator('fin-movement-counterparty-field [data-slot=select-trigger]').first(),
      );
      await expect(hoja.getByRole('button', { name: /Guardar movimiento/ })).toBeInViewport();
    });

    for (const [tipo, esPrestada] of [
      [/Transferencia a otra cuenta/, false],
      [/Avance de tarjeta/, false],
      [/Compra con tarjeta prestada/, true],
    ] as const) {
      test(String(tipo) + ' usa el espacio del panel sin mover el pie', async ({ page }, testInfo) => {
        await ir(page, 'movements');
        await page.locator('[data-tour=nuevo-movimiento]').click({ timeout: 10_000 });
        const formulario = page.locator('[data-slot=formulario-de-movimiento]');
        const hoja = page.locator('[data-superficie]').filter({ has: formulario });
        await expect(formulario).toBeVisible();
        await limitarHoja(hoja);
        await hoja.getByRole('tab', { name: 'Gasto', exact: true }).tap();
        await elegir(formulario.locator('[data-tour=form-operacion]'), 'Tipo', tipo);
        const monto = formulario.locator('[data-tour=form-monto] [data-slot=monto-destacado]');
        const fecha = formulario.locator('[data-tour=form-fecha] fin-date-field button').first();
        await mismaFila(monto, fecha);
        if (esPrestada) {
          await mismaFila(
            formulario.locator('[data-tour=form-tasa] input'),
            formulario.locator('[data-tour=form-plazo] input'),
          );
        } else {
          await mismaFila(
            formulario.locator('[data-tour=form-cuenta] [data-slot=select-trigger]'),
            formulario.locator('[data-tour=form-cuenta-destino] [data-slot=select-trigger]'),
          );
        }
        const categoria = formulario.locator('fin-movement-category-field-tableta button').first();
        if (await categoria.count()) {
          await mismaFila(categoria, formulario.locator('[data-tour=form-descripcion] input'));
        }
        const guardar = hoja.getByRole('button', { name: /Guardar movimiento/ });
        await expect(guardar).toBeInViewport();
        const caja = await hoja.boundingBox();
        const cuerpo = hoja.locator('[data-slot=cuerpo-de-hoja]');
        const espacioInferior = await cuerpo.evaluate((el) => {
          const contenido = el.querySelector('[data-slot=formulario-de-movimiento]')!;
          return el.getBoundingClientRect().bottom - contenido.getBoundingClientRect().bottom;
        });
        expect(espacioInferior).toBeLessThanOrEqual(32);
        const limite = await hoja.evaluate((el) => Number.parseFloat(getComputedStyle(el).maxHeight));
        expect(caja!.height).toBeLessThanOrEqual(Math.min(height, limite || height) + 2);
        expect(caja!.y + caja!.height).toBeLessThanOrEqual(height + 1);
        expect(caja!.y).toBeGreaterThanOrEqual(0);
        if (!anchoHoja) expect(Math.abs(caja!.x + caja!.width / 2 - width / 2)).toBeLessThanOrEqual(1);
        if (!anchoHoja && ((width === 1024 && tipo.source.includes('Avance')) || (width === 768 && esPrestada))) {
          const path = testInfo.outputPath(width === 1024 ? 'avance-horizontal.png' : 'prestada-vertical.png');
          await hoja.screenshot({ path, animations: 'disabled' });
          await testInfo.attach('Panel con datos sintéticos', { path, contentType: 'image/png' });
          console.log('Captura de prueba: ' + path);
        }
      });
    }
  });
}
