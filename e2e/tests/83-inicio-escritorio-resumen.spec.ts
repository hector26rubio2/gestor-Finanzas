import { expect, test, type Locator } from '../support/fixtures';
import { apiUrl, identificadorDeCorrida, webUrl } from '../support/entorno';
import { hoy } from '../support/tablero';
import { ir } from '../support/ui';

const sinRecorte = async (locator: Locator) => {
  await expect(locator).toBeVisible();
  await expect.poll(() => locator.evaluate((nodo) => nodo.scrollWidth - nodo.clientWidth)).toBeLessThanOrEqual(1);
};

test('Inicio Escritorio conserva el resumen de Ultrawide y muestra completos mes y semana', async ({
  page,
  apiComo,
  semilla,
}, info) => {
  test.skip(
    !/^finanzas_e2e_inicio_escritorio_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
      [apiUrl, webUrl].some((url) => new URL(url).hostname !== 'localhost'),
    'Solo datos ficticios en el carril exclusivo de Inicio Escritorio',
  );
  const api = await apiComo('superadmin');
  const categoria = await api.exigir<{ id: string }>('POST', '/api/v1/categories', {
    name: 'Mercado de referencia de Escritorio',
    type: 2,
    color: '#7c3aed',
    icon: 'cart',
  });
  for (let i = 0; i < 10; i++) {
    await api.exigir('POST', '/api/v1/movements', {
      date: hoy(),
      kind: 2,
      effect: 2,
      flow: 2,
      description: 'Movimiento ficticio de Escritorio ' + (i + 1),
      amount: { amount: String(321_000 + i * 3_570), currency: 'COP' },
      links: { account: semilla.cuentas.ahorros, category: categoria.id },
      idempotencyKey: 'inicio-escritorio-' + identificadorDeCorrida + '-' + i,
    });
  }
  for (const [width, height] of [
    [1280, 720],
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await ir(page, 'dashboard?vista=resumen');
    const escritorio = page.locator('[data-slot=inicio-escritorio]');
    const resumen = escritorio.locator('[data-slot=resumen-escritorio]');
    const periodo = escritorio.locator('[data-slot=selector-periodo-chip]');
    const indicadores = resumen.locator('[data-visual=indicadores] fin-indicador');
    await expect(indicadores).toHaveCount(5);
    await expect(resumen.getByText('Tasa de ahorro', { exact: true })).toBeVisible();
    for (const visual of [
      'flujo',
      'categorias',
      'tendencia',
      'cuentas',
      'tarjetas',
      'presupuestos',
      'deudores',
      'agenda',
    ]) {
      await expect(resumen.locator('[data-visual=' + visual + ']')).toBeVisible();
    }
    const kpis = await indicadores.evaluateAll((nodos) =>
      nodos.map((nodo) => {
        const valor = nodo.querySelector('[data-slot=cifra-del-indicador]')!;
        const titulo = nodo.querySelector('[data-slot=etiqueta-del-indicador]')!;
        return {
          top: Math.round(nodo.getBoundingClientRect().top),
          valor: valor.scrollWidth - valor.clientWidth,
          titulo: titulo.scrollWidth - titulo.clientWidth,
        };
      }),
    );
    expect(kpis, `KPI sin recortes a ${width}px`).toEqual(
      kpis.map((kpi) => ({ ...kpi, valor: Math.min(kpi.valor, 1), titulo: Math.min(kpi.titulo, 1) })),
    );
    expect(new Set(kpis.map((kpi) => kpi.top)).size).toBe(1);
    await sinRecorte(resumen);
    const columnaCentral = escritorio.locator('[data-slot=columna-central]');
    await expect
      .poll(() => columnaCentral.evaluate((nodo) => nodo.scrollHeight - nodo.clientHeight))
      .toBeLessThanOrEqual(1);

    const lateral = resumen.locator('[data-slot=panel-derecho]');
    const principal = resumen.locator('[data-slot=resumen-escritorio-principal]');
    await expect(lateral).toBeVisible();
    expect(
      await lateral
        .locator('[data-visual]')
        .evaluateAll((nodos) => nodos.map((nodo) => nodo.getAttribute('data-visual'))),
    ).toEqual(['cuentas', 'tarjetas', 'agenda', 'presupuestos', 'deudores']);
    const [rectPrincipal, rectLateral] = await Promise.all([principal.boundingBox(), lateral.boundingBox()]);
    expect(rectPrincipal!.x + rectPrincipal!.width).toBeLessThan(rectLateral!.x + 1);
    const carrusel = resumen.locator('[data-slot=carrusel-resumen-escritorio]');
    const pista = carrusel.locator('[data-slot=carrusel-pista]');
    const avance = carrusel.locator('[data-slot=carrusel-punto]').nth(1);
    if (width === 1280) {
      await expect(avance).toBeEnabled();
      await avance.click();
      await expect.poll(() => pista.evaluate((nodo) => nodo.scrollLeft)).toBeGreaterThan(20);
      await pista.focus();
      await pista.press('Home');
      await expect.poll(() => pista.evaluate((nodo) => nodo.scrollLeft)).toBeLessThanOrEqual(1);
      const controles = carrusel.locator('[data-slot=carrusel-controles]');
      const [cajaPista, cajaPuntos] = await Promise.all([pista.boundingBox(), controles.boundingBox()]);
      expect(Math.abs(cajaPuntos!.y - (cajaPista!.y + cajaPista!.height))).toBeLessThanOrEqual(1);
      await expect(carrusel.locator('[data-slot=carrusel-anterior], [data-slot=carrusel-siguiente]')).toHaveCount(0);
    } else {
      await expect(carrusel.locator('[data-slot=carrusel-controles]')).toHaveCount(0);
    }

    const tabla = resumen.locator('[data-slot=tabla-reciente]');
    await expect(tabla.locator('tbody tr')).toHaveCount(8);
    await expect(tabla.getByRole('columnheader')).toHaveCount(5);
    await expect
      .poll(() =>
        tabla.evaluate((el) => {
          const host = el.parentElement!;
          return el.getBoundingClientRect().width - host.getBoundingClientRect().width;
        }),
      )
      .toBeLessThanOrEqual(1.5);
    await sinRecorte(periodo);
    await periodo.click();
    const panel = page.locator('[data-slot=selector-periodo-panel]');
    await expect(panel.getByRole('button', { name: /^septiembre$/i, exact: true })).toBeVisible();
    const modos = panel.getByRole('tablist');
    for (const nombre of ['Semana', 'Mes']) await sinRecorte(modos.getByRole('tab', { name: nombre, exact: true }));
    await modos.getByRole('tab', { name: 'Semana', exact: true }).click();
    const semana = panel.locator('[data-slot=selector-periodo-resumen]');
    await expect(semana).toBeVisible();
    await sinRecorte(semana);
    const rango = (await semana.textContent())!.trim();
    await expect(periodo).toContainText(rango);
    await sinRecorte(periodo);
    await modos.getByRole('tab', { name: 'Rango', exact: true }).click();
    const rangoAbierto = panel.locator('app-selector-periodo-rango');
    await expect(rangoAbierto).toBeVisible();
    await expect
      .poll(async () => {
        const r = await panel.locator('..').boundingBox();
        return Boolean(r && r.x >= 8 && r.x + r.width <= width - 8);
      })
      .toBe(true);
    await sinRecorte(rangoAbierto);
    await panel.getByRole('button', { name: 'Listo', exact: true }).click();
    await expect(panel).toHaveCount(0);
    if (width === 1280) {
      await periodo.click();
      await modos.getByRole('tab', { name: 'Semana', exact: true }).click();
      const elegirEnSpartan = async (campo: Locator, nombre: string | RegExp) => {
        await campo.getByRole('combobox').click();
        await page.getByRole('option', { name: nombre, exact: true }).click();
        await expect(panel).toBeVisible();
      };
      const anio = panel.locator('[data-slot=selector-periodo-elegir-anio]');
      await elegirEnSpartan(anio, '2023');
      await elegirEnSpartan(panel.locator('[data-slot=selector-periodo-mes-semana]'), /^julio$/i);
      const semanas = panel.locator('[data-slot=selector-periodo-semanas]').getByRole('button');
      await expect(semanas).toHaveCount(6);
      await semanas.first().click();
      await expect(periodo).toContainText('Semana 26');
      await modos.getByRole('tab', { name: 'Mes', exact: true }).click();
      await elegirEnSpartan(anio, '2019');
      await panel.getByRole('button', { name: /^septiembre$/i, exact: true }).click();
      await expect(periodo).toContainText(/septiembre.*2019/i);
      await modos.getByRole('tab', { name: 'Año', exact: true }).click();
      await elegirEnSpartan(anio, '2004');
      await expect(periodo).toContainText('2004');
      await panel.getByRole('button', { name: 'Hoy', exact: true }).click();
      await expect(panel).toHaveCount(0);
      const actual = new Date(hoy() + 'T12:00:00Z');
      await expect(periodo).toContainText(new RegExp('^' + actual.getUTCDate() + ' '));
    }

    await expect(escritorio.getByRole('tab', { name: 'Estadística', exact: true })).toBeVisible();
    await expect(escritorio.getByRole('tab', { name: 'Explorar', exact: true })).toBeVisible();
    await ir(page, 'dashboard?vista=resumen&escala=month');
    await expect(resumen).toBeVisible();
    const captura = info.outputPath('inicio-escritorio-' + width + '.png');
    await escritorio.screenshot({ path: captura, animations: 'disabled' });
    await info.attach('Escritorio ' + width, { path: captura, contentType: 'image/png' });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await ir(page, 'dashboard?vista=tablero');
  await expect(page.locator('[data-slot=explorar-escritorio]')).toBeVisible();
  await expect(page.locator('fin-inicio-kpis')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const size of [
    { width: 1280, height: 720 },
    { width: 2560, height: 1080 },
  ]) {
    await page.setViewportSize(size);
    await ir(page, 'dashboard?vista=tablero');
    const tablero = page.locator('fin-selector-de-tableros');
    const kpis = page.locator('fin-inicio-kpis');
    await expect(kpis).toBeVisible();
    const posicion = async () => {
      const [indicadores, cabecera] = await Promise.all([kpis.boundingBox(), tablero.boundingBox()]);
      return indicadores!.y - cabecera!.y;
    };
    const antes = await posicion();
    await tablero.locator('[data-slot=tablero-selector]').getByRole('combobox').click();
    const lista = page.getByRole('listbox');
    await expect(lista).toBeVisible();
    expect(await lista.evaluate((el) => !!el.closest('.cdk-overlay-pane'))).toBe(true);
    await expect.poll(async () => Math.abs((await posicion()) - antes)).toBeLessThanOrEqual(1);
    await page.keyboard.press('Escape');
    await expect(lista).toHaveCount(0);
    await tablero.getByRole('button', { name: 'Nuevo tablero' }).click();
    const acciones = tablero.locator('[data-slot=tablero-acciones-panel]');
    await expect(acciones).toBeVisible();
    expect(await acciones.evaluate((el) => getComputedStyle(el).position)).toBe('absolute');
    await expect.poll(async () => Math.abs((await posicion()) - antes)).toBeLessThanOrEqual(1);
    await acciones.getByRole('button', { name: 'Cancelar' }).click();
    await expect(acciones).toHaveCount(0);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await ir(page, 'dashboard?vista=tablero');
  await page.getByRole('tab', { name: 'Estadística', exact: true }).click();
  const estadistica = page.locator('fin-inicio-estadistica');
  await expect(estadistica).toBeVisible();
  await expect(estadistica.locator('[data-slot=estadistica-coleccion]')).toHaveClass(/estadistica-fluida/);
  const interiores = await estadistica.locator('fin-flow-item').evaluateAll((items) =>
    items.flatMap((item) =>
      Array.from(item.querySelectorAll('div, ul'))
        .filter(
          (el) => el.scrollHeight > el.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(el).overflowY),
        )
        .map((el) => el.className),
    ),
  );
  expect(interiores).toEqual([]);
  await expect(page.locator('[data-slot=resumen-escritorio]')).toHaveCount(0);
});
