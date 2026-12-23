import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Nombre de gráfica conserva el cursor dentro del campo en la comparación de Tableta', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ir(page, 'dashboard?vista=estadistica');
  const referencia = new URL('/__e2e-comparacion-caret', page.url());
  await page.route(referencia.href, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><body style="margin:0;display:flex;gap:12px;background:#12131b">
      <div style="width:522px;height:696px;overflow:hidden"><iframe title="Vertical" width="768" height="1024" style="border:0;transform:scale(.68);transform-origin:top left" src="/dashboard?vista=estadistica"></iframe></div>
      <div style="width:696px;height:522px;overflow:hidden"><iframe title="Horizontal" width="1024" height="768" style="border:0;transform:scale(.68);transform-origin:top left" src="/dashboard?vista=estadistica"></iframe></div>
    </body>`,
    }),
  );
  await page.goto(referencia.href);
  for (const nombre of ['Vertical', 'Horizontal']) {
    const local = page.locator('iframe[title=' + nombre + ']');
    const app = local.contentFrame();
    await app.locator('[data-slot=estadistica-agregar-grafica]').click();
    const campo = app.locator('input[name=widgetTitle]');
    await expect(campo).toBeVisible();
    const contorno = app.locator('[data-tour=widget-nombre] [data-slot=contorno-editable]');
    await expect(contorno).toBeVisible();
    expect(
      await contorno.evaluate((borde) => {
        const caja = borde.getBoundingClientRect();
        const input = borde.querySelector('input')!;
        const editable = input.getBoundingClientRect();
        const punto = document.elementFromPoint(caja.left + 2, caja.top + 2);
        return {
          cursorBorde: punto ? getComputedStyle(punto).cursor : '',
          cursorEditable: getComputedStyle(input).cursor,
          dentro: editable.left >= caja.left + 3 && editable.top >= caja.top + 3 && editable.bottom <= caja.bottom - 3,
          ancho: innerWidth,
        };
      }),
    ).toEqual({
      cursorBorde: 'default',
      cursorEditable: 'text',
      dentro: true,
      ancho: nombre === 'Vertical' ? 768 : 1024,
    });
    await contorno.click({ position: { x: 2, y: 2 } });
    await expect(campo).toBeFocused();
    await campo.pressSequentially('Prueba de nombre');
    await expect(campo).toHaveValue('Prueba de nombre');
    await page.screenshot({ path: info.outputPath('nombre-' + nombre + '.png'), caret: 'initial' });
    await campo.press('Escape');
  }
});
