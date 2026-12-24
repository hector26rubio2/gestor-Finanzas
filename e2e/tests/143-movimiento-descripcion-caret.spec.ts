import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

// La página HTML sintética de comparación se suministra con page.route.
// El service worker de la PWA puede navegarla al shell de la app antes del interceptor.
test.use({ serviceWorkers: 'block' });

test('Nuevo movimiento: Descripción mantiene el puntero correcto en la comparación de Tableta al 68%', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ir(page, 'movements');
  const referencia = new URL('/__e2e-comparacion-descripcion-caret', page.url());
  await page.route(referencia.href, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body:
        '<!doctype html><body style="margin:0;display:flex;gap:12px;background:#12131b">' +
        '<div style="width:522px;height:696px;overflow:hidden"><iframe title="Vertical" width="768" height="1024" style="border:0;transform:scale(.68);transform-origin:top left" src="/movements"></iframe></div>' +
        '<div style="width:696px;height:522px;overflow:hidden"><iframe title="Horizontal" width="1024" height="768" style="border:0;transform:scale(.68);transform-origin:top left" src="/movements"></iframe></div></body>',
    }),
  );
  await page.goto(referencia.href);
  for (const [orientacion, ancho] of [
    ['Vertical', 768],
    ['Horizontal', 1024],
  ] as const) {
    const vista = page.locator('iframe[title=' + orientacion + ']');
    const tableta = vista.contentFrame();
    await tableta.locator('[data-tour=nuevo-movimiento]').click();
    const formulario = tableta.locator('[data-slot=formulario-de-movimiento]');
    const gasto = tableta
      .locator('[data-slot=pestanas-tipo-movimiento]')
      .getByRole('tab', { name: 'Gasto', exact: true });
    await gasto.click();
    await expect(gasto).toHaveAttribute('aria-selected', 'true');
    const campo = formulario.locator('fin-field[data-tour=form-descripcion]');
    const editor = campo.locator('input[name=description]');
    await expect(editor).toBeVisible();
    await editor.scrollIntoViewIfNeeded();

    // Sin el arreglo el mismo input pintaba el borde y capturaba el puntero.
    const medicion = await editor.evaluate((el) => {
      const contorno = el.closest('[data-slot=contorno-editable]') ?? el;
      const caja = contorno.getBoundingClientRect();
      const interior = el.getBoundingClientRect();
      const hit = (x: number, y: number) => {
        const objetivo = document.elementFromPoint(x, y);
        return { cursor: objetivo ? getComputedStyle(objetivo).cursor : '', editor: objetivo === el };
      };
      return {
        superior: hit(caja.left + caja.width / 2, caja.top + 2),
        izquierdo: hit(caja.left + 2, caja.top + caja.height / 2),
        editable: hit(interior.left + interior.width / 2, interior.top + interior.height / 2),
        dentro: interior.left >= caja.left + 3 && interior.top >= caja.top + 3 && interior.bottom <= caja.bottom - 3,
        ancho: innerWidth,
      };
    });
    await info.attach('Puntero de Descripción: ' + orientacion, {
      body: JSON.stringify(medicion, null, 2),
      contentType: 'application/json',
    });
    expect(medicion).toEqual({
      superior: { cursor: 'default', editor: false },
      izquierdo: { cursor: 'default', editor: false },
      editable: { cursor: 'text', editor: true },
      dentro: true,
      ancho,
    });

    const contorno = campo.locator('[data-slot=contorno-editable]');
    await contorno.click({ position: { x: 2, y: 2 } });
    await expect(editor).toBeFocused();
    await editor.pressSequentially('Descripcion local sin guardar');
    await expect(editor).toHaveValue('Descripcion local sin guardar');
    await page.screenshot({ path: info.outputPath('descripcion-' + orientacion + '.png'), caret: 'initial' });
    await editor.press('Escape');
    await expect(formulario).toBeHidden();
  }
});
