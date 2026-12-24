import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

// La página HTML sintética de comparación se suministra con page.route.
// El service worker de la PWA puede navegarla al shell de la app antes del interceptor.
test.use({ serviceWorkers: 'block' });

const editables =
  'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([disabled]):not([readonly]):visible,textarea:not([disabled]):not([readonly]):visible';
test('audita todos los campos visibles de Nuevo movimiento en Tableta al 68%', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ir(page, 'movements');
  const referencia = new URL('/__e2e-movimientos-contornos-tableta', page.url());
  await page.route(referencia.href, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body:
        '<!doctype html><body style="margin:0;display:flex;gap:12px">' +
        '<div style="width:522px;height:696px;overflow:hidden"><iframe title="Vertical" width="768" height="1024" style="border:0;transform:scale(.68);transform-origin:top left" src="/movements"></iframe></div>' +
        '<div style="width:696px;height:522px;overflow:hidden"><iframe title="Horizontal" width="1024" height="768" style="border:0;transform:scale(.68);transform-origin:top left" src="/movements"></iframe></div></body>',
    }),
  );
  await page.goto(referencia.href);
  const mediciones: unknown[] = [];
  const errores: unknown[] = [];
  for (const orientacion of ['Vertical', 'Horizontal']) {
    const app = page.locator('iframe[title=' + orientacion + ']').contentFrame();
    const formulario = app.locator('[data-slot=formulario-de-movimiento]');
    for (const tipo of [/^Gasto$/i, /^Ingreso$/i]) {
      await app.locator('[data-tour=nuevo-movimiento]').click();
      const pestaña = app.locator('[data-slot=pestanas-tipo-movimiento]').getByRole('tab', { name: tipo });
      await pestaña.click();
      await expect(pestaña).toHaveAttribute('aria-selected', 'true');
      const auditar = async (variante: string, zona = formulario) => {
        await expect(formulario.locator('input[name=description]')).toBeVisible();
        const campos = zona.locator(editables);
        for (const campo of await campos.all()) {
          await campo.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }));
          const dato = await campo.evaluate((el) => {
            const input = el as HTMLInputElement | HTMLTextAreaElement;
            const contorno = input.closest('[data-slot=contorno-editable], [data-slot=monto-destacado]') ?? input;
            const caja = contorno.getBoundingClientRect();
            const interior = input.getBoundingClientRect();
            const hit = (x: number, y: number) => {
              const objetivo = document.elementFromPoint(x, y);
              return { cursor: objetivo ? getComputedStyle(objetivo).cursor : '', editor: objetivo === input };
            };
            return {
              nombre: input.name,
              tipo: input.type,
              slot: contorno.getAttribute('data-slot'),
              contornoPropio: contorno !== input,
              superior: hit(caja.left + caja.width / 2, caja.top + 2),
              izquierdo: hit(caja.left + 2, caja.top + caja.height / 2),
              interior: hit(interior.left + interior.width / 2, interior.top + interior.height / 2),
            };
          });
          const nativo = /^(date|time|datetime-local|month|week|range|color)$/.test(dato.tipo);
          if (!nativo) {
            const dentro = dato.interior.editor && /^(text|auto)$/.test(dato.interior.cursor);
            // Un input nativo sin envolvente (como el buscador de iconos) no tiene
            // un contorno exterior dentro de su rectángulo; se verifica editor/foco.
            const fuera =
              !dato.contornoPropio ||
              [dato.superior, dato.izquierdo].every((p) => !p.editor && /^(default|auto|pointer)$/.test(p.cursor));
            if (!dentro || !fuera) errores.push({ orientacion, variante, ...dato });
            await campo.click();
            await expect(campo).toBeFocused();
            await campo.press('End');
          } else {
            await campo.focus();
            await expect(campo).toBeFocused();
          }
          mediciones.push({ orientacion, variante, ...dato });
        }
      };
      await auditar(tipo.source);
      if (tipo.source.includes('Gasto')) {
        const nueva = formulario.locator('[data-tour=form-categoria-nueva]');
        if (await nueva.isVisible()) {
          await nueva.click();
          const alta = app.locator('[data-slot=alta-categoria-movimiento]');
          const nombre = alta.locator('input[name=nuevaCategoria]');
          await expect(nombre).toBeVisible();
          await auditar('Alta de categoria', alta);
          await nombre.press('Escape');
          await expect(alta).toBeHidden();
        }
        const operacion = formulario.locator('[data-tour=form-operacion] [data-slot=select-trigger]');
        await operacion.click();
        await expect(app.getByRole('listbox')).toBeVisible();
        const tarjeta = app.getByRole('option', { name: /tarjeta.*prestada|prestada.*tarjeta/i }).first();
        if (await tarjeta.isVisible()) {
          await tarjeta.click();
          await auditar('Tarjeta prestada');
        } else {
          await page.keyboard.press('Escape');
          mediciones.push({ orientacion, variante: 'Tarjeta prestada no disponible' });
        }
        await operacion.click();
        const traslado = app.getByRole('option', { name: /Transferencia a otra cuenta/i }).first();
        await traslado.click();
        await auditar('Transferencia entre cuentas');
      }
      await formulario.press('Escape');
      await expect(formulario).toBeHidden();
    }
  }
  await info.attach('auditoria de contornos', {
    body: JSON.stringify(mediciones, null, 2),
    contentType: 'application/json',
  });
  console.log('CAMPOS', JSON.stringify(mediciones));
  expect(errores).toEqual([]);
});
