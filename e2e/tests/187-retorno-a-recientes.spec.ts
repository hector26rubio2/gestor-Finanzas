import { expect, test, type Page } from '../support/fixtures';
import { desplazar, hoy, rangoDe } from '../support/tablero';
import { ir } from '../support/ui';

const diaConMercado = desplazar(hoy(), 'month', -1).slice(0, 8) + '04';
const semana = rangoDe(diaConMercado, 'week');
const resumen = `dashboard?vista=resumen&escala=week&fecha=${diaConMercado}&categoria=Mercado`;
const filtros = new RegExp(`periodo=${semana.start}\\.\\.${semana.end}&categoria=Mercado`);

async function esperarMovimientos(page: Page): Promise<void> {
  const vista = page.locator(
    '[data-slot=movimientos-movil], [data-slot=movimientos-vertical], [data-slot=movimientos-horizontal]',
  );
  await expect(vista).toBeVisible();
  await page.evaluate(async () => {
    await new Promise<void>((listo) => requestAnimationFrame(() => requestAnimationFrame(() => listo())));
    const transiciones = document.getAnimations().filter((animacion) => {
      const efecto = animacion.effect;
      return efecto instanceof KeyframeEffect && efecto.pseudoElement?.startsWith('::view-transition');
    });
    await Promise.allSettled(transiciones.map((animacion) => animacion.finished));
  });
}
for (const [width, height] of [
  [390, 700],
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Retorno a Inicio ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });

    test('Atrás conserva filtros, posición y foco al volver de Ver todos', async ({ page }) => {
      await ir(page, resumen);
      const enlace = page.locator('[data-retorno-recientes]').getByRole('link', { name: 'Ver todos', exact: true });
      await expect(enlace).toHaveAttribute('href', filtros);
      // Mide el contenido real, no la altura transitoria de los esqueletos.
      if (width === 390) {
        await expect(
          page.locator('[data-retorno-recientes]').getByText('Mercado semanal', { exact: true }),
        ).toBeVisible();
      }
      await expect(page.locator('[data-page=dashboard] fin-skeleton')).toHaveCount(0);
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((listo) => requestAnimationFrame(() => requestAnimationFrame(() => listo())));
      });
      await enlace.scrollIntoViewIfNeeded();
      await enlace.focus();
      const posicion = await page.evaluate(() => scrollY);
      if (width === 390) expect(posicion).toBeGreaterThan(0);
      await enlace.press('Enter');
      await expect(page).toHaveURL(filtros);
      await esperarMovimientos(page);
      await page.goBack();
      await expect(page).toHaveURL(/\/dashboard\?.*categoria=Mercado/);
      await expect(enlace).toHaveAttribute('href', filtros);
      await expect(enlace).toBeFocused();
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(posicion);
    });
  });
}

test('entrar a Movimientos por la barra no restaura foco en Recientes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ir(page, resumen);
  const enlace = page.locator('[data-retorno-recientes]').getByRole('link', { name: 'Ver todos', exact: true });
  await expect(enlace).toBeVisible();
  await page.locator('fin-mobile-navigation a[href="/movements"]').filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/movements/);
  await esperarMovimientos(page);
  await page.goBack();
  await expect(enlace).toBeVisible();
  await expect(enlace).not.toBeFocused();
});

test('Retorno a Inicio 390 limita la posición si desaparece contenido y respeta un nuevo desplazamiento', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await ir(page, resumen);
  const enlace = page.locator('[data-retorno-recientes]').getByRole('link', { name: 'Ver todos', exact: true });
  await expect(enlace).toHaveAttribute('href', filtros);
  await expect(page.locator('[data-retorno-recientes]').getByText('Mercado semanal', { exact: true })).toBeVisible();
  await expect(page.locator('[data-page=dashboard] fin-skeleton')).toHaveCount(0);
  // Emula contenido transitorio que desaparece al volver, conservando la ruta y el enlace reales.
  await enlace.evaluate((el) => {
    const fila = el.closest('[data-retorno-recientes]')!;
    const espacio = document.createElement('div');
    espacio.style.height = '400px';
    fila.before(espacio);
  });
  await enlace.scrollIntoViewIfNeeded();
  await enlace.focus();
  const anterior = await page.evaluate(() => scrollY);
  await enlace.press('Enter');
  await expect(page).toHaveURL(filtros);
  await esperarMovimientos(page);
  await page.goBack();
  await expect(enlace).toBeFocused();
  await expect(page.locator('[data-page=dashboard] fin-skeleton')).toHaveCount(0);
  const maximo = () =>
    page.evaluate(() => document.scrollingElement!.scrollHeight - document.scrollingElement!.clientHeight);
  expect(anterior).toBeGreaterThan(await maximo());
  await expect.poll(async () => (await maximo()) - (await page.evaluate(() => scrollY))).toBe(0);
  await page.keyboard.press('Home');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.evaluate(() => {
    const espacio = document.createElement('div');
    espacio.style.height = '600px';
    document.querySelector('[data-page=dashboard]')!.append(espacio);
  });
  await page.evaluate(
    () => new Promise<void>((listo) => requestAnimationFrame(() => requestAnimationFrame(() => listo()))),
  );
  expect(await page.evaluate(() => scrollY)).toBe(0);
});
