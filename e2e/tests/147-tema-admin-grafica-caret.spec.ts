import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

async function comprobarPunteroYEscritura(page: Page, campo: Locator, texto: string, marco = campo) {
  await expect(campo).toBeVisible();
  await marco.scrollIntoViewIfNeeded();
  const caja = (await campo.boundingBox())!;
  const cajaMarco = (await marco.boundingBox())!;
  const punto = (x: number, y: number) =>
    marco.evaluate(
      (borde, p) => {
        const objetivo = document.elementFromPoint(p.x, p.y);
        if (!objetivo) return { cursor: '', etiqueta: '', slot: '', dentro: false, editable: false };
        return {
          cursor: getComputedStyle(objetivo).cursor,
          etiqueta: objetivo.tagName.toLowerCase(),
          slot: objetivo.getAttribute('data-slot') ?? '',
          dentro: borde.contains(objetivo),
          editable: objetivo.matches('input, textarea, [contenteditable=true]'),
        };
      },
      { x, y },
    );
  let x = caja.x + caja.width / 2;
  let borde = cajaMarco.y + 1;
  const centro = caja.y + caja.height / 2;
  const cursorEnBorde = async () => {
    const resultado = await punto(x, borde);
    if (!resultado.dentro) return resultado;
    if (resultado.cursor === 'default' || (resultado.cursor === 'auto' && !resultado.editable)) return 'flecha';
    return resultado;
  };

  await page.mouse.move(x, borde);
  await expect.poll(cursorEnBorde).toBe('flecha');
  const lecturaBorde = await punto(x, borde);
  await page.mouse.move(x, centro);
  await expect.poll(() => punto(x, centro)).toMatchObject({ cursor: 'text', dentro: true, editable: true });
  console.log(
    'Contorno, superficie editable:',
    JSON.stringify({ borde: lecturaBorde, centro: await punto(x, centro) }),
  );

  await page.mouse.click(x, centro);
  await expect(campo).toBeFocused();
  await campo.press('Control+a');
  await campo.pressSequentially(texto);
  await expect(campo).toHaveValue(texto);
  await marco.scrollIntoViewIfNeeded();
  const actual = (await marco.boundingBox())!;
  const entradaActual = (await campo.boundingBox())!;
  x = entradaActual.x + entradaActual.width / 2;
  borde = actual.y + 1;
  await page.mouse.move(x, borde);
  await expect.poll(cursorEnBorde).toBe('flecha');
  await expect(campo).toBeFocused();
}

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Otros campos editables de Tableta ' + width, () => {
    test.use({ viewport: { width, height } });
    test.beforeEach(async ({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));
    async function probar(page: Page, input: Locator, valor: string) {
      await expect(input).toBeVisible();
      const exterior = input.locator(
        'xpath=ancestor::*[@data-slot="contorno-editable" or @data-slot="input-group"][1]',
      );
      await comprobarPunteroYEscritura(page, input, valor, (await exterior.count()) === 1 ? exterior : input);
    }
    test('Nombre del tema en el estudio de Apariencia', async ({ page }) => {
      await ir(page, 'settings?section=studio');
      await probar(page, page.locator('input[name=themeName]'), 'Tema ficticio');
    });
    test('Búsqueda de Usuarios en Administración', async ({ page }) => {
      await ir(page, 'admin?tab=users');
      await probar(page, page.locator('[data-slot=admin-tableta] fin-search-field input').first(), 'Usuario ficticio');
    });
    test('Límite de intervalos y selector de distribución en Agregar gráfica', async ({ page }) => {
      await ir(page, 'dashboard?vista=estadistica');
      await page.locator('[data-slot=estadistica-agregar-grafica]').click();
      const panel = page.locator('[data-slot=panel-creador-grafica-tableta]');
      const distribucion = panel.locator('[data-tour=widget-ancho] [data-slot=select-trigger]');
      await expect(distribucion).toHaveCSS('cursor', 'pointer');
      await panel.getByRole('radio', { name: 'Distribución histórica de gastos', exact: true }).click();
      await probar(page, panel.locator('[data-tour=widget-datos] input[type=number]'), '12');
      await page.keyboard.press('Escape');
      await expect(panel).toHaveCount(0);
    });
  });
}
