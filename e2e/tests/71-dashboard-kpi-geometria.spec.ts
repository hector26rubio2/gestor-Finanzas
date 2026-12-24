import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Inicio compacta el KPI de 120 a 110 px y no recorta gráfico ni pie en escritorio o Ultrawide', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'dashboard?vista=tablero');
  for (const width of [1440, 2560]) {
    await page.setViewportSize({ width, height: 1080 });
    await expect(page.locator(width === 2560 ? 'fin-inicio-ultra' : 'fin-inicio-escritorio')).toBeVisible();
    const progreso = page.locator('fin-kpi').filter({ hasText: 'Utilización de cupo de tarjetas' });
    await expect(progreso.locator('[data-slot="kpi-progress"]')).toBeVisible();
    const mini = page
      .locator('fin-kpi')
      .filter({ has: page.locator('[data-slot="kpi-mini-chart"] canvas, [data-slot="kpi-mini-chart"] svg') })
      .first();
    await expect(mini).toBeVisible();
    const medir = async (tarjeta: typeof progreso) =>
      tarjeta.evaluate((el) => {
        const caja = el.getBoundingClientRect();
        const rect = (selector: string) => {
          const hijo = el.querySelector<HTMLElement>(selector);
          if (!hijo) return null;
          const r = hijo.getBoundingClientRect();
          return { altura: r.height, top: r.top - caja.top, bottom: caja.bottom - r.bottom };
        };
        return {
          alto: caja.height,
          pie: rect('[data-slot="kpi-footer"]'),
          progreso: rect('[data-slot="kpi-progress"]'),
          grafica: rect('[data-slot="kpi-mini-chart"]'),
          delta: rect('[data-slot="kpi-delta"]'),
          cifra: rect('[data-slot="kpi-value"]'),
        };
      });
    const carrusel = page.locator('fin-kpi-strip fin-carrusel-paginas');
    const pista = carrusel.locator('[data-slot="carrusel-pista"]');
    await expect(pista).toBeVisible();
    await expect(carrusel.locator('[data-slot="fila-kpis"]').nth(1)).toBeVisible();
    const tarjetas = await page.locator('fin-kpi-strip fin-kpi').evaluateAll((nodos) =>
      nodos.map((kpi) => {
        const caja = kpi.getBoundingClientRect();
        const cifra = kpi.querySelector('strong')!;
        const titulo = kpi.querySelector('[data-slot=kpi-label]')!;
        return {
          top: caja.top,
          visible: (() => {
            const pista = kpi.closest('[data-slot="carrusel-pista"]')!.getBoundingClientRect();
            return caja.left >= pista.left - 1 && caja.right <= pista.right + 1;
          })(),
          ancho: caja.width,
          recorteCifra: cifra.scrollWidth - cifra.clientWidth,
          recorteTitulo: titulo.scrollHeight - titulo.clientHeight,
        };
      }),
    );
    const primeraFila = tarjetas.filter((kpi) => kpi.visible && Math.abs(kpi.top - tarjetas[0].top) < 2);
    if (width === 1440) expect(primeraFila).toHaveLength(4);
    else {
      const visibles = tarjetas.filter((kpi) => kpi.visible);
      expect(primeraFila).toHaveLength(Math.ceil(visibles.length / 2));
      expect(primeraFila.length).toBeGreaterThanOrEqual(4);
    }
    expect(Math.min(...primeraFila.map((kpi) => kpi.ancho))).toBeGreaterThan(199);
    expect(primeraFila.every((kpi) => kpi.recorteCifra < 2 && kpi.recorteTitulo < 2)).toBe(true);

    if (width === 1440) {
      const siguiente = carrusel.locator('[data-slot="carrusel-punto"]').nth(1);
      await expect(siguiente).toBeEnabled();
      await siguiente.click();
      await expect.poll(() => pista.evaluate((el) => el.scrollLeft)).toBeGreaterThan(100);
      await pista.focus();
      await pista.press('Home');
      await expect.poll(() => pista.evaluate((el) => el.scrollLeft)).toBe(0);
    }

    const barras = await medir(progreso);
    const grafico = await medir(mini);
    expect(barras.alto).toBeCloseTo(110, 1);
    expect(grafico.alto).toBeCloseTo(110, 1);
    expect(barras.pie?.bottom).toBeGreaterThan((barras.progreso?.bottom ?? 0) + (barras.progreso?.altura ?? 0));
    expect(grafico.grafica?.bottom).toBeGreaterThan(3);
    expect(grafico.delta?.top).toBeLessThanOrEqual(8);
    expect(grafico.cifra?.top).toBeGreaterThan((grafico.delta?.top ?? 0) + (grafico.delta?.altura ?? 0));
    await info.attach('geometria-' + width, {
      body: JSON.stringify({ width, primeraFila, barras, grafico }, null, 2),
      contentType: 'application/json',
    });
    await progreso
      .locator('xpath=ancestor::fin-kpi-strip[1]')
      .locator('section')
      .first()
      .screenshot({
        path: info.outputPath('kpis-' + width + '.png'),
      });
    if (width === 2560) {
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.evaluate(() => document.documentElement.classList.add('dark'));
      await progreso
        .locator('xpath=ancestor::fin-kpi-strip[1]')
        .locator('section')
        .first()
        .screenshot({
          path: info.outputPath('kpis-2560-oscuro.png'),
        });
    }
  }
});

test('un indicador nuevo aparece en el mismo carrusel al salir de Personalizar', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'dashboard?vista=tablero');
  const indicadores = page.locator('fin-kpi-strip');
  const carrusel = indicadores.locator('fin-carrusel-paginas');
  await expect(carrusel).toBeVisible();
  await page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }).click();
  const personalizar = page.locator('[data-slot="customize"]');
  const agregarGrafica = personalizar.getByRole('button', { name: 'Agregar gráfica', exact: true });
  await expect(agregarGrafica).toBeVisible();
  await agregarGrafica.click();
  const editorDeGrafica = page.getByRole('dialog', { name: 'Agregar gráfica' });
  await expect(editorDeGrafica).toBeVisible();
  await editorDeGrafica.getByRole('button', { name: 'Cancelar' }).click();
  await expect(carrusel).toHaveCount(0);
  await expect(indicadores.locator('[data-editable]')).not.toHaveCount(0);
  await indicadores.getByRole('button', { name: 'Crear indicador' }).click();
  const dialogo = page.getByRole('dialog');
  const etiqueta = 'KPI de prueba del carrusel';
  await dialogo.getByRole('textbox', { name: 'Nombre' }).fill(etiqueta);
  await dialogo.getByRole('button', { name: 'Agregar indicador' }).click();
  await expect(indicadores.getByText(etiqueta, { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Explorar' }).click();
  await expect(carrusel.getByText(etiqueta, { exact: true })).toHaveCount(1);
  const pista = carrusel.locator('[data-slot="carrusel-pista"]');
  await pista.focus();
  await pista.press('End');
  await expect(carrusel.getByText(etiqueta, { exact: true })).toBeInViewport();
});

test('redimensionar un KPI no cambia el ancho del vecino al salir de Personalizar', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'dashboard?vista=tablero');
  const indicadores = page.locator('fin-kpi-strip');
  const carrusel = indicadores.locator('fin-carrusel-paginas');
  await expect(carrusel).toBeVisible();
  const tarjetas = carrusel.locator('[data-flow-id]');
  await expect(tarjetas.nth(1)).toBeVisible();
  const ids = await tarjetas.evaluateAll((nodos) => nodos.slice(0, 2).map((nodo) => nodo.getAttribute('data-flow-id')));
  const tarjeta = (id: string | null) => indicadores.locator('[data-flow-id="' + id + '"]');
  const ancho = (id: string | null) => tarjeta(id).evaluate((el) => el.getBoundingClientRect().width);
  await expect.poll(() => ancho(ids[0])).toBeGreaterThan(199);
  const [antes, vecino] = await Promise.all(ids.map(ancho));
  await page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }).click();
  await expect.poll(() => ancho(ids[1])).toBeGreaterThan(0);
  const vecinoEditando = await ancho(ids[1]);
  await tarjeta(ids[0]).getByRole('slider', { name: 'Arrastra para cambiar el ancho' }).press('ArrowRight');
  expect(await ancho(ids[1])).toBeCloseTo(vecinoEditando, 1);
  await page.getByRole('tab', { name: 'Explorar' }).click();
  await expect(carrusel).toBeVisible();
  await expect.poll(() => ancho(ids[0])).toBeGreaterThan(antes + 20);
  expect(await ancho(ids[1])).toBeCloseTo(vecino, 1);
});
