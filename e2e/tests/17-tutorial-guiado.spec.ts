import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';
import type { Page } from '@playwright/test';

test.describe('Tutorial guiado', () => {
  test.use({ viewport: { width: 1366, height: 900 } });

  test('TUT-01 desde Preferencias se lanza, avanza con Siguiente y Escape lo cierra', async ({ page }) => {
    await ir(page, 'settings?section=tutorial');
    const popover = page.locator('.driver-popover');
    await expect(popover).toHaveCount(0);

    await page.getByTestId('ver-tutorial').click();
    await expect(popover).toBeVisible();
    const primerTitulo = await popover.locator('.driver-popover-title').innerText();
    await expect(popover.locator('.driver-popover-progress-text')).toContainText('1');

    await popover.getByRole('button', { name: 'Siguiente' }).click();
    await expect(popover.locator('.driver-popover-title')).not.toHaveText(primerTitulo);
    await expect(popover.locator('.driver-popover-progress-text')).toContainText('2');

    await page.keyboard.press('Escape');
    await expect(popover).toHaveCount(0);
    await expect(page.getByTestId('ver-tutorial')).toBeFocused();
  });

  test('TUT-02 el interruptor de ofrecer al entrar queda guardado', async ({ page }) => {
    await ir(page, 'settings?section=tutorial');
    const interruptor = page.getByRole('switch', { name: 'Ofrecer el tutorial al entrar' });
    await expect(interruptor).not.toBeChecked();
    await interruptor.click();
    await expect(interruptor).toBeChecked();
    await page.reload();
    await page.getByTestId('oferta-ahora-no').click();
    await expect(page.getByRole('switch', { name: 'Ofrecer el tutorial al entrar' })).toBeChecked();
  });

  test('TUT-03 el centro lanza «Registrar un gasto»: abre el formulario, señala el monto y al cerrar lo cierra', async ({
    page,
  }) => {
    await ir(page, 'settings?section=tutorial');
    const catalogo = page.getByTestId('catalogo-de-tutoriales');
    await expect(catalogo.locator('[data-guia="gasto"]')).toBeVisible();
    await page.getByTestId('buscar-guia').fill('gasto');
    await expect(catalogo.locator('[data-guia="crear-widget"]')).toHaveCount(0);
    await page.getByTestId('abrir-centro-de-tutoriales').click();
    const centro = page.getByTestId('centro-de-tutoriales');
    await expect(centro).toBeVisible();
    await page.getByTestId('buscar-tutorial').fill('gasto');
    const tarjeta = centro.locator('[data-guia="gasto"]');
    await expect(tarjeta).toBeVisible();
    await expect(centro.locator('[data-guia="crear-widget"]')).toHaveCount(0);
    await tarjeta.getByRole('button', { name: 'Empezar' }).click();

    const popover = page.locator('.driver-popover');
    await expect(popover).toBeVisible();
    await expect(page.locator('[data-tour="form-tipo"]')).toBeVisible();
    await popover.getByRole('button', { name: 'Siguiente' }).click();
    await popover.getByRole('button', { name: 'Siguiente' }).click();
    await expect(page.locator('[data-tour="form-monto"] .driver-active-element')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(popover).toHaveCount(0);
    await expect(page.locator('[data-tour="form-monto"]')).toHaveCount(0);
  });

  test('TUT-04 cambiar el idioma en la oferta cambia el texto de inmediato', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('finanzas.tutorial.al-entrar', 'true'));
    await ir(page, 'dashboard');
    const oferta = page.getByTestId('oferta-del-tutorial');
    await expect(oferta).toBeVisible();
    await expect(page.getByText('¿Quieres un recorrido por la aplicación?')).toBeVisible();
    try {
      await oferta.getByRole('tab', { name: 'English' }).click();
      await expect(page.getByText('Would you like a tour of the app?')).toBeVisible();
    } finally {
      await oferta.getByRole('tab', { name: 'Español' }).click();
      await expect(page.getByText('¿Quieres un recorrido por la aplicación?')).toBeVisible();
    }
  });

  test('TUT-08 Ultrawide usa catálogo y detalle en la misma pantalla y arranca una guía con teclado', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 2560, height: 1080 });
    const navegacionDesde = Date.now();
    await ir(page, 'settings?section=tutorial');
    const area = page.locator('[data-slot="preferencias-ultra"] [data-slot="columna-de-detalle"]');
    const catalogo = area.getByTestId('catalogo-de-tutoriales');
    const lista = catalogo.getByTestId('lista-amplia-de-tutoriales');
    const detalle = catalogo.getByTestId('detalle-amplio-de-tutorial');
    const buscar = catalogo.getByTestId('buscar-guia');
    await expect(lista).toBeVisible();
    await expect(detalle).toBeVisible();
    console.info('Tutorial Ultrawide: navegacion y catalogo listo (%d ms)', Date.now() - navegacionDesde);
    const medidas = await Promise.all([
      area.boundingBox(),
      catalogo.boundingBox(),
      lista.boundingBox(),
      detalle.boundingBox(),
    ]);
    const [cuerpo, anchoCatalogo, anchoLista, anchoDetalle] = medidas;
    expect(cuerpo && anchoCatalogo && anchoLista && anchoDetalle).toBeTruthy();
    expect(anchoCatalogo!.width / cuerpo!.width).toBeGreaterThan(0.9);
    expect(anchoDetalle!.x).toBeGreaterThan(anchoLista!.x + anchoLista!.width);

    await area.getByTestId('abrir-centro-de-tutoriales').press('Enter');
    await expect(buscar).toBeFocused();
    await expect(page.getByTestId('centro-de-tutoriales')).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);

    const idioma = catalogo.getByTestId('idioma-del-catalogo-amplio');
    await expect(idioma).toBeVisible();
    const desborde = () => area.evaluate((el) => el.scrollHeight - el.clientHeight);
    await expect.poll(desborde).toBeLessThanOrEqual(1);
    const posicionInicial = await buscar.boundingBox();
    await lista.hover();
    await page.mouse.wheel(0, 900);
    await expect.poll(() => lista.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await lista.press('End');
    await expect(lista.locator('[data-guia]').last()).toBeInViewport();
    expect(Math.abs(((await buscar.boundingBox())?.y ?? NaN) - (posicionInicial?.y ?? NaN))).toBeLessThanOrEqual(1);
    await expect(detalle).toBeInViewport();
    expect((await idioma.boundingBox())!.y).toBeGreaterThan((await detalle.boundingBox())!.y);

    await page.setViewportSize({ width: 3440, height: 1440 });
    await expect.poll(desborde).toBeLessThanOrEqual(1);
    await expect(buscar).toBeInViewport();
    await expect(detalle).toBeInViewport();
    expect((await detalle.boundingBox())!.x).toBeGreaterThan((await lista.boundingBox())!.x);

    await page.setViewportSize({ width: 2560, height: 768 });
    const guias = lista.locator('[data-guia] button');
    const masLarga = await guias.evaluateAll((botones) =>
      botones
        .map((boton) => Number(boton.querySelector('small')?.textContent?.match(/\d+/)?.[0] ?? 0))
        .reduce((mayor, actual, indice, todos) => (actual > todos[mayor] ? indice : mayor), 0),
    );
    await guias.nth(masLarga).click();
    const pasos = detalle.getByTestId('pasos-amplios-de-tutorial');
    // Large reading text models an overflowing, long guide without assuming a particular catalog length.
    await page.addStyleTag({
      content: '[data-testid="pasos-amplios-de-tutorial"] ol { font-size: 1.6rem; line-height: 2.8; }',
    });
    const empezar = detalle.getByRole('button', { name: 'Empezar' });
    const posicionEmpezar = (await empezar.boundingBox())?.y;
    await pasos.press('End');
    await expect.poll(() => pasos.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await expect(pasos.locator('li').last()).toBeInViewport();
    expect(Math.abs(((await empezar.boundingBox())?.y ?? NaN) - (posicionEmpezar ?? NaN))).toBeLessThanOrEqual(1);
    await expect.poll(desborde).toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 3440, height: 1440 });

    const gasto = lista.locator('[data-guia="gasto"]').getByRole('button');
    await gasto.press('Enter');
    await expect(gasto).toHaveAttribute('aria-pressed', 'true');
    await expect(detalle.getByRole('heading', { name: 'Registrar un gasto' })).toBeVisible();

    await buscar.fill('sin-resultados-para-esta-guia');
    await expect(lista.locator('[data-guia]')).toHaveCount(0);
    await expect(detalle).toHaveCount(0);
    await buscar.fill('gasto');
    await expect(detalle.getByRole('heading', { name: 'Registrar un gasto' })).toBeVisible();

    const iniciarDesde = Date.now();
    await detalle.getByRole('button', { name: 'Empezar' }).press('Enter');
    await expect(page.locator('.driver-popover')).toBeVisible();
    console.info('Tutoriales Ultrawide: abrir guía desde catálogo (%d ms)', Date.now() - iniciarDesde);
    await expect(page.locator('[data-tour="form-tipo"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.driver-popover')).toHaveCount(0);
    await expect(page.locator('[data-tour="form-tipo"]')).toHaveCount(0);
  });

  const iniciarGuia = async (page: Page, ruta: string, busqueda: string) => {
    await ir(page, ruta);
    await page.getByRole('button', { name: /Buscar movimientos, categorías, cuentas/ }).click();
    const entrada = page.locator('[role=dialog]').last().locator('input').first();
    await entrada.fill(busqueda);
    await page.keyboard.press('Enter');
    await expect(page.locator('.driver-popover')).toBeVisible();
  };

  test('TUT-05 la guía de compra con tarjeta abre el formulario con la tarjeta de crédito', async ({ page }) => {
    await iniciarGuia(page, 'movements', 'compra con tarjeta');
    await expect(page.locator('[role=dialog] [data-tour="form-cuenta"]')).toBeVisible();
    await expect(page.locator('.driver-active-element')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.driver-popover')).toHaveCount(0);
    await expect(page.locator('[role=dialog]')).toHaveCount(0);
  });

  test('TUT-06 la guía de operaciones de inversión abre el detalle y el formulario', async ({ page }) => {
    await iniciarGuia(page, 'portfolio', 'aportes retiros');
    await expect(page.locator('[data-tour="detalle-operacion"]')).toBeVisible();
    await page.locator('.driver-popover').getByRole('button', { name: 'Siguiente' }).click();
    await expect(page.locator('[data-tour="form-operacion-tipo"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.driver-popover')).toHaveCount(0);
    await expect(page.locator('[role=dialog], [data-slot=sheet-content]')).toHaveCount(0);
  });

  test('TUT-07 la guía de crear widget entra en personalizar, abre el creador y lo cierra al salir', async ({
    page,
  }) => {
    await iniciarGuia(page, 'dashboard', 'crear un widget');
    await page.locator('.driver-popover').getByRole('button', { name: 'Siguiente' }).click();
    await expect(page).toHaveURL(/vista=tablero/);
    await expect(page.locator('[data-tour="dashboard-panel"]')).toBeVisible();
    await page.locator('.driver-popover').getByRole('button', { name: 'Siguiente' }).click();
    await page.locator('.driver-popover').getByRole('button', { name: 'Siguiente' }).click();
    await expect(page.locator('[data-tour="widget-nombre"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.driver-popover')).toHaveCount(0);
    await expect(page.locator('[data-tour="widget-nombre"]')).toHaveCount(0);
    await expect(page.locator('[data-tour="dashboard-panel"]')).toHaveCount(0);
  });
});
