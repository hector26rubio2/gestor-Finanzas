import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Agregar y editar gráfica usan diálogo ancho y dos opciones por fila en Escritorio y Ultrawide', async ({
  page,
}) => {
  for (const [width, height] of [
    [1440, 900],
    [2560, 1080],
    [3440, 1440],
  ] as const) {
    await page.setViewportSize({ width, height });
    await ir(page, 'reports');
    await page.getByRole('tab', { name: 'Explorador', exact: true }).click();
    const agregar = page.getByRole('button', { name: 'Agregar gráfica', exact: true });
    const editor = page.getByRole('dialog');
    const verificar = async () => {
      await expect(editor).toBeVisible();
      await expect
        .poll(() =>
          editor.evaluate((dialogo) => {
            const base = parseFloat(getComputedStyle(document.documentElement).fontSize);
            return dialogo.getBoundingClientRect().width / base;
          }),
        )
        .toBeCloseTo(62, 1);
      const grupos = editor.locator('[data-slot="galeria-visual-opciones"]');
      await expect(grupos).toHaveCount(8);
      await expect
        .poll(() =>
          grupos.evaluateAll((grillas) =>
            grillas.map((grilla) => getComputedStyle(grilla).gridTemplateColumns.trim().split(/\s+/u).length),
          ),
        )
        .toEqual(Array.from({ length: 8 }, () => 2));
    };
    await agregar.click();
    await verificar();
    const opcion = editor.getByRole('radio', { name: 'Barras verticales', exact: true });
    await opcion.focus();
    await opcion.press('Enter');
    await expect(opcion).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
    await expect(editor).toHaveCount(0);

    await page.locator('app-tarjetas-del-explorador [data-tour="explorador-editar"]').first().click();
    await verificar();
    await expect(editor.getByRole('heading', { name: 'Editar gráfica', exact: true })).toBeVisible();
    await editor.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(editor).toHaveCount(0);
  }
});
