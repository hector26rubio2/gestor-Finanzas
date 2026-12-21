import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Reportes Escritorio y Ultrawide no desplazan la página; cada panel ocupa el espacio disponible', async ({
  page,
}) => {
  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
    [2560, 1080],
    [3440, 1440],
  ] as const) {
    await page.setViewportSize({ width, height });
    await ir(page, 'reports?meses=3');
    const ultra = page.locator(width < 2560 ? '[data-slot=reportes-escritorio]' : '[data-slot=reportes-ultra]');
    const control = ultra.locator('[data-slot="reportes-control-panel"]');
    const paneles = [
      ['Resumen visual', 'reportes-panel-resumen'],
      ['Comparar periodos', 'reportes-contexto'],
      ['Estimación y suscripciones', 'reportes-prevision'],
      ['Flujo y presupuesto', 'reportes-panel-finanzas'],
      ['Calendario y calidad', 'reportes-analisis'],
      ['Deuda y patrimonio', 'reportes-secundarios'],
    ] as const;

    const verificarLienzo = async () => {
      await expect
        .poll(() =>
          ultra.locator('[data-slot="lienzo-de-reportes"]').evaluate((lienzo) => ({
            sinDesbordeHorizontal: document.documentElement.scrollWidth <= innerWidth + 1,
            sinScrollGeneral: (document.scrollingElement?.scrollHeight ?? innerHeight) <= innerHeight + 1,
            dentroDeLaVentana: lienzo.getBoundingClientRect().bottom <= innerHeight + 1,
            desbordeLienzo: getComputedStyle(lienzo).overflowY,
          })),
        )
        .toEqual({
          sinDesbordeHorizontal: true,
          sinScrollGeneral: true,
          dentroDeLaVentana: true,
          desbordeLienzo: 'hidden',
        });
    };

    const grafica = ultra.locator('[data-slot="reportes-principal"] fin-reporte');
    await expect(grafica).toBeVisible();
    await grafica.evaluate((elemento) => elemento.setAttribute('data-prueba-montaje', 'original'));
    const serieIngresos = grafica.getByRole('button', { name: 'Ingresos', exact: true });
    const serieGastos = grafica.getByRole('button', { name: 'Gastos', exact: true });
    await expect(serieIngresos).toHaveAttribute('aria-pressed', 'true');
    await serieIngresos.click();
    await expect(serieIngresos).toHaveAttribute('aria-pressed', 'false');
    await expect(serieGastos).toBeDisabled();
    await serieIngresos.click();
    await expect(serieGastos).toBeEnabled();
    await expect.poll(async () => (await grafica.locator('fin-chart').boundingBox())?.height ?? 999).toBeLessThan(270);

    for (const [nombre, slot] of paneles) {
      const panel = control.getByRole('button', { name: nombre, exact: true });
      await panel.click();
      await expect(panel).toHaveAttribute('aria-pressed', 'true');
      await expect(grafica).toHaveAttribute('data-prueba-montaje', 'original');
      await expect(ultra.locator('[data-slot="' + slot + '"]')).toBeVisible();
      await verificarLienzo();
    }
    await control.getByRole('button', { name: 'Resumen visual' }).click();
    await control.getByRole('button', { name: 'Siguiente', exact: true }).click();
    const finanzas = ultra.locator('[data-slot="reportes-panel-finanzas"]');
    await expect(finanzas).toBeVisible();
    const flujo = finanzas.locator('details.panel').first();
    await expect(flujo).toHaveAttribute('open', '');
    await flujo.locator('summary.titulo-card').click();
    await expect(flujo).not.toHaveAttribute('open', '');
    await flujo.locator('summary.titulo-card').click();
    await expect(flujo).toHaveAttribute('open', '');
    await expect(grafica).toHaveAttribute('data-prueba-montaje', 'original');

    await control.getByRole('button', { name: 'Comparar periodos' }).click();
    const fijar = ultra.locator('[data-slot="comparar-controles"]').getByRole('button', { name: 'Fijar comparación' });
    if (!(await fijar.isVisible())) {
      await ultra
        .locator('[data-slot="comparar-controles"]')
        .getByRole('button', { name: /periodo anterior/i })
        .click();
    }
    await fijar.click();
    await control.getByRole('button', { name: 'Flujo y presupuesto' }).click();
    const fijada = ultra.locator('[data-slot="comparacion-fijada"]');
    await expect(fijada).toBeVisible();
    await expect(ultra.locator('[data-slot="reportes-panel-finanzas"]')).toBeVisible();
    await expect(grafica).toHaveAttribute('data-prueba-montaje', 'original');
    await verificarLienzo();
    await fijada.getByRole('button', { name: 'Soltar comparación' }).click();
    await expect(fijada).toHaveCount(0);
    await ultra.getByRole('tab', { name: 'Explorador' }).click();
    await expect(ultra.getByRole('heading', { name: 'Explorador de datos' })).toBeVisible();
    await expect(ultra.locator('[data-slot=explorador-filtros-plegables]')).toBeVisible();
    await expect(ultra.locator('[data-slot=explorador-busqueda]')).toBeVisible();
    await verificarLienzo();
  }
});

test('Reportes permite cerrar un mes histórico desde los selectores Spartan', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'reports?meses=1&mes=2024-02');
  const ultra = page.locator('[data-slot="reportes-ultra"]');
  const controles = ultra.locator('[data-slot="reportes-control-panel"]');
  await controles.getByRole('button', { name: 'Flujo y presupuesto' }).click();
  const periodo = ultra.locator('[data-slot="periodo-de-flujo"]');
  await expect(periodo.locator('time')).toHaveText(['2024-02-01', '2024-02-29']);
  await expect(ultra.getByText(/No hay límites de presupuesto guardados/)).toBeVisible();

  await ultra.getByRole('combobox', { name: 'Mes de cierre del reporte' }).click();
  await page.getByRole('option', { name: 'marzo', exact: true }).click();
  await expect(page).toHaveURL(/mes=2024-03/);
  await expect(periodo.locator('time')).toHaveText(['2024-03-01', '2024-03-31']);
  await expect(ultra.locator('[data-slot="reportes-principal"] fin-reporte')).toBeVisible();

  await ultra.getByRole('combobox', { name: 'Año del reporte' }).click();
  await page.getByRole('option', { name: '2025', exact: true }).click();
  await expect(periodo.locator('time')).toHaveText(['2025-03-01', '2025-03-31']);
});

test('Comparar periodos permite elegir dos referencias e intercambiar la principal con la base', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'reports?meses=1&mes=2024-11');
  const ultra = page.locator('[data-slot="reportes-ultra"]');
  await ultra
    .locator('[data-slot="reportes-control-panel"]')
    .getByRole('button', { name: 'Comparar periodos' })
    .click();
  const controles = ultra.locator('[data-slot="comparar-controles"]');
  const base = controles.getByLabel('Mes base', { exact: true });
  const primera = controles.getByLabel('Mes de referencia', { exact: true });
  const segunda = controles.getByLabel('Segunda referencia (opcional)', { exact: true });
  await expect(base).toHaveValue('2024-11');
  await primera.fill('2024-10');
  await primera.dispatchEvent('change');
  await segunda.fill('2024-09');
  await segunda.dispatchEvent('change');
  const resultados = ultra.locator('[data-slot="etiquetas-de-comparacion"]');
  await expect(resultados).toHaveCount(2);
  await expect(resultados.nth(0)).toContainText('2024-10-31');
  await expect(resultados.nth(1)).toContainText('2024-09-30');
  await controles.getByRole('button', { name: 'Intercambiar periodos' }).click();
  await expect(base).toHaveValue('2024-10');
  await expect(primera).toHaveValue('2024-11');
  await expect(segunda).toHaveValue('2024-09');
  await expect(page).toHaveURL(/referencia=2024-11/);
  await expect(resultados.nth(0)).toContainText('2024-11-30');
  const bloque = ultra.locator('[data-slot="comparacion-plegable"]').first();
  const flecha = bloque.locator(':scope > summary [data-slot="flecha-plegable"]');
  await expect(flecha).toBeVisible();
  await expect(base).toBeInViewport();
  await expect(primera).toBeInViewport();
  const abierta = await flecha.evaluate((el) => getComputedStyle(el).transform);
  await bloque.locator(':scope > summary').click();
  await expect(bloque).not.toHaveAttribute('open', '');
  await expect(base).toBeInViewport();
  expect(await flecha.evaluate((el) => getComputedStyle(el).transform)).not.toBe(abierta);
  await bloque.locator(':scope > summary').click();
  await controles.getByRole('button', { name: 'Quitar segunda referencia' }).click();
  await expect(resultados).toHaveCount(1);
});

test('Las referencias A y B muestran exactamente sus meses de cierre con duración de doce o un mes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'reports?meses=12&mes=2026-01&comparar=personalizado&referencia=2025-08&referencia2=2026-09');
  const controles = page.locator('[data-slot="comparar-controles"]');
  await expect(controles.getByLabel('Mes base')).toHaveValue('2026-01');
  await expect(controles.getByLabel('Mes de referencia', { exact: true })).toHaveValue('2025-08');
  await expect(controles.getByLabel('Segunda referencia (opcional)')).toHaveValue('2026-09');
  await expect(controles.locator('[data-slot="comparar-rango-base"]')).toContainText('2025-02-01 – 2026-01-31');
  await expect(controles.locator('[data-slot="comparar-rango-a"]')).toContainText('2024-09-01 – 2025-08-31');
  await expect(controles.locator('[data-slot="comparar-rango-b"]')).toContainText('2025-10-01 – 2026-09-30');
  await controles.getByRole('combobox', { name: 'Duración de la comparación' }).click();
  await page.getByRole('option', { name: 'Un mes', exact: true }).click();
  await expect(controles.locator('[data-slot="comparar-rango-base"]')).toContainText('2026-01-01 – 2026-01-31');
  await expect(controles.locator('[data-slot="comparar-rango-a"]')).toContainText('2025-08-01 – 2025-08-31');
  await expect(controles.locator('[data-slot="comparar-rango-b"]')).toContainText('2026-09-01 – 2026-09-30');
});

test('Fijar conserva la base y ambas referencias al cambiar el periodo general en otra sección', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'reports?meses=1&mes=2026-01&comparar=personalizado&referencia=2025-08&referencia2=2026-09');
  const ultra = page.locator('[data-slot="reportes-ultra"]');
  const controles = ultra.locator('[data-slot="comparar-controles"]');
  await controles.getByRole('button', { name: 'Fijar comparación' }).click();
  await ultra
    .locator('[data-slot="reportes-control-panel"]')
    .getByRole('button', { name: 'Flujo y presupuesto' })
    .click();
  const fijada = ultra.locator('[data-slot="comparacion-fijada"]');
  await expect(fijada).toBeVisible();
  const originales = await fijada.locator('[data-slot="etiquetas-de-comparacion"]').allTextContents();
  expect(originales).toHaveLength(2);
  await ultra.getByRole('combobox', { name: 'Mes de cierre del reporte' }).click();
  await page.getByRole('option', { name: 'febrero', exact: true }).click();
  await expect(page).toHaveURL(/mes=2026-02/);
  await expect(fijada).toBeVisible();
  expect(await fijada.locator('[data-slot="etiquetas-de-comparacion"]').allTextContents()).toEqual(originales);
  await fijada.getByRole('button', { name: 'Soltar comparación' }).click();
  await expect(fijada).toHaveCount(0);
});
