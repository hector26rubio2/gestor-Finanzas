import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Administración Ultrawide: el resumen aprovecha el ancho sin desbordes', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'admin');
  const raiz = page.locator('[data-slot="admin-ultra"]');
  const zona = raiz.locator('[data-slot="zona-de-seccion"]');
  await expect(raiz.locator('[data-seccion="summary"]')).toHaveAttribute('aria-current', 'page');
  for (const [width, height] of [
    [2560, 840],
    [2560, 1080],
    [3440, 1440],
  ]) {
    await page.setViewportSize({ width, height });
    const usuarios = zona.locator('[data-slot="admin-summary-usuarios"]');
    const organizaciones = zona.locator('[data-slot="admin-summary-organizaciones"]');
    await expect(usuarios).toBeVisible();
    await expect(organizaciones).toBeVisible();
    await expect(zona.locator('[data-slot="admin-kpi-compacto"]')).toHaveCount(5);
    const [izquierda, derecha] = await Promise.all([usuarios.boundingBox(), organizaciones.boundingBox()]);
    expect(izquierda!.x + izquierda!.width).toBeLessThan(derecha!.x);
    await expect(zona.getByRole('meter', { name: /Usuarios activos/ })).toHaveAttribute('aria-valuenow', /^\d+$/);
    expect(await zona.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(2);
  }
});

test('Administración Ultrawide: las siete secciones se abren desde el riel y respetan la ruta', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'admin');
  const raiz = page.locator('[data-slot="admin-ultra"]');
  for (const id of ['users', 'roles', 'organizations', 'flags', 'audit', 'errors', 'summary']) {
    const boton = raiz.locator(`[data-seccion="${id}"]`);
    await boton.focus();
    await page.keyboard.press('Enter');
    await expect(boton).toHaveAttribute('aria-current', 'page');
    if (id !== 'summary') await expect(page).toHaveURL(new RegExp(`tab=${id}`));
    expect(await raiz.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(2);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document
              .getAnimations()
              .filter((animacion) =>
                (animacion.effect as KeyframeEffect | null)?.pseudoElement?.startsWith('::view-transition'),
              ).length,
        ),
      )
      .toBe(0);
  }
});

test('Resumen Escritorio pagina Organizaciones y Actividad sin desborde', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await ir(page, 'admin');
  for (const slot of ['admin-summary-organizaciones', 'admin-summary-actividad']) {
    const pie = page.locator('[data-slot="' + slot + '"] fin-table footer');
    await expect(pie).toBeVisible();
    expect(await pie.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
});
