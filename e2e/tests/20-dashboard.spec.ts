import { readFileSync } from 'node:fs';
import {
  apiUrl,
  archivoSemilla,
  credencialesLector,
  estadoPropietario,
  identificadorDeCorrida,
} from '../support/entorno';
import { analizarAxe, contenedoresDeGraficaConScroll, desbordeHorizontal } from '../support/auditoria';
import { expect, test } from '../support/fixtures';
import type { Locator, Page } from '../support/fixtures';
import {
  abrirPaleta,
  dialogo,
  elegir,
  elegirPendientes,
  guardarDialogo,
  ir,
  llenarNumerosVacios,
  panelLateral,
} from '../support/ui';
import { nombres } from '../support/semilla';
import {
  abrirTablero,
  aplicarFiltro,
  contextoCon,
  contextoDelLector,
  conteoDelResumen,
  escribirComo,
  contenedorDeTabla,
  desplazar,
  disenoDelTablero,
  leerTablero,
  descripcionesDeLaTabla,
  elegirEscala,
  enRango,
  comprobarEscala,
  etiquetaDelPeriodo,
  hoy,
  iniciarApi,
  kpisRecortados,
  movimientosDelRango,
  numeroDe,
  quitarFiltro,
  rangoDe,
  tablerosDelUsuario,
  valorDeKpiDeResumen,
  sumarDias,
  totalesDe,
  totalesDelServidor,
  type Escala,
} from '../support/tablero';

const corrida = identificadorDeCorrida;
const semilla = () => JSON.parse(readFileSync(archivoSemilla, 'utf8'));

function etiquetaDeKpi(page: Page, etiqueta: string): Locator {
  return page
    .locator('fin-kpi')
    .filter({ has: page.getByText(etiqueta, { exact: true }) })
    .first();
}

async function numeroDeKpi(page: Page, etiqueta: string): Promise<number> {
  const kpi = etiquetaDeKpi(page, etiqueta);
  await expect(kpi).toBeVisible();
  return numeroDe(((await kpi.locator('strong').first().textContent()) ?? '').trim());
}

test.beforeAll(async () => {
  const { cuentas, catalogos } = semilla();
  await sembrarGasto(
    await iniciarApi(),
    'restaurante-hoy',
    hoy(),
    12_000,
    catalogos.restaurantes,
    `E2E restaurante hoy ${corrida}`,
    cuentas.efectivo,
  );
});

const categoriaPeriodo = `E2E Periodo ${corrida}`;
const fechas = { hoy: hoy(), hace8: sumarDias(hoy(), -8), hace40: sumarDias(hoy(), -40) };
const montos = { hoy: 11_000, hace8: 22_000, hace40: 33_000 };
const descripciones = {
  hoy: `E2E periodo hoy ${corrida}`,
  hace8: `E2E periodo hace 8 días ${corrida}`,
  hace40: `E2E periodo hace 40 días ${corrida}`,
};

async function sembrarGasto(
  api: Awaited<ReturnType<typeof iniciarApi>>,
  clave: string,
  fecha: string,
  monto: number,
  categoria: string,
  descripcion: string,
  cuenta: string = semilla().cuentas.ahorros,
) {
  return api.exigir('POST', '/api/v1/movements', {
    date: fecha,
    kind: 2,
    effect: 2,
    flow: 2,
    amount: { amount: String(monto), currency: 'COP' },
    links: { account: cuenta, category: categoria },
    description: descripcion,
    idempotencyKey: `e2e-das-${corrida}-${clave}`,
  });
}

async function crearCategoria(api: Awaited<ReturnType<typeof iniciarApi>>, nombre: string, tipo = 2) {
  const creada = await api.exigir('POST', '/api/v1/categories', {
    name: nombre,
    type: tipo,
    color: '#7c3aed',
    icon: 'cart',
  });
  return creada.id as string;
}

test.describe.configure({ mode: 'serial' });

async function borrarTablerosDeLaPrueba() {
  const api = await iniciarApi();
  const tableros = (await api.exigir('GET', '/api/v1/dashboards')) as { id: string; name: string }[];
  for (const tablero of tableros.filter((x) => x.name.startsWith('E2E ')))
    await api.llamar('DELETE', `/api/v1/dashboards/${tablero.id}`);
}

test.beforeAll(borrarTablerosDeLaPrueba);
test.afterAll(borrarTablerosDeLaPrueba);

test.describe('Tablero: periodo, filtros y cifras', () => {
  let categoria = '';

  test.beforeAll(async () => {
    const api = await iniciarApi();
    categoria = await crearCategoria(api, categoriaPeriodo);
    for (const clave of ['hoy', 'hace8', 'hace40'] as const)
      await sembrarGasto(api, clave, fechas[clave], montos[clave], categoria, descripciones[clave]);
  });

  test('DAS-10 el periodo (día, semana, mes, año) y las flechas mueven el rango y las cifras', async ({ page }) => {
    await abrirTablero(page);
    await aplicarFiltro(page, 'categoria', categoriaPeriodo);
    await elegirEscala(page, 'Mes');
    const casos: { escala: Escala; nombre: 'Día' | 'Semana' | 'Mes' | 'Año' }[] = [
      { escala: 'day', nombre: 'Día' },
      { escala: 'week', nombre: 'Semana' },
      { escala: 'month', nombre: 'Mes' },
      { escala: 'year', nombre: 'Año' },
    ];
    for (const { escala, nombre } of casos) {
      await elegirEscala(page, nombre);
      const rango = rangoDe(hoy(), escala);
      const esperados = (['hoy', 'hace8', 'hace40'] as const).filter((clave) => enRango(fechas[clave], rango));
      const gasto = esperados.reduce((suma, clave) => suma + montos[clave], 0);
      await expect.poll(() => numeroDeKpi(page, 'Gastos'), { message: `gastos en ${nombre}` }).toBe(gasto);
      await expect.poll(() => conteoDelResumen(page), { message: `conteo en ${nombre}` }).toBe(esperados.length);
      await expect
        .poll(async () => (await descripcionesDeLaTabla(page).catch(() => [])).sort(), {
          message: `tabla en ${nombre}`,
        })
        .toEqual(esperados.map((clave) => descripciones[clave]).sort());
      await expect(page).toHaveURL(escala === 'month' ? /^(?!.*escala=)/ : new RegExp(`escala=${escala}`));
    }

    await elegirEscala(page, 'Mes');
    const mesActual = rangoDe(hoy(), 'month');
    const anterior = rangoDe(desplazar(hoy(), 'month', -1), 'month');
    const etiquetaActual = (await etiquetaDelPeriodo(page).textContent())?.trim();
    await page.getByRole('button', { name: 'Periodo anterior' }).click();
    await expect.poll(async () => (await etiquetaDelPeriodo(page).textContent())?.trim()).not.toBe(etiquetaActual);
    const enAnterior = (['hoy', 'hace8', 'hace40'] as const).filter((c) => enRango(fechas[c], anterior));
    await expect.poll(() => numeroDeKpi(page, 'Gastos')).toBe(enAnterior.reduce((suma, c) => suma + montos[c], 0));
    await page.getByRole('button', { name: 'Periodo siguiente' }).click();
    await expect.poll(async () => (await etiquetaDelPeriodo(page).textContent())?.trim()).toBe(etiquetaActual);
    const enActual = (['hoy', 'hace8', 'hace40'] as const).filter((c) => enRango(fechas[c], mesActual));
    await expect.poll(() => numeroDeKpi(page, 'Gastos')).toBe(enActual.reduce((suma, c) => suma + montos[c], 0));

    await elegirEscala(page, 'Día');
    await page.getByRole('button', { name: 'Periodo anterior' }).click();
    const ancla = sumarDias(hoy(), -1);
    const ayer = rangoDe(ancla, 'day');
    const enAyer = (['hoy', 'hace8', 'hace40'] as const).filter((c) => enRango(fechas[c], ayer));
    await expect.poll(() => numeroDeKpi(page, 'Gastos')).toBe(enAyer.reduce((suma, c) => suma + montos[c], 0));
    await expect(page).toHaveURL(new RegExp(`fecha=${ancla}`));
  });

  test('DAS-12 los KPI coinciden con lo que calcula la API y no se recortan', async ({ page }) => {
    await abrirTablero(page);
    for (const escala of [
      { escala: 'month' as const, nombre: 'Mes' as const },
      { escala: 'year' as const, nombre: 'Año' as const },
    ]) {
      await elegirEscala(page, escala.nombre);
      const rango = rangoDe(hoy(), escala.escala);
      const movimientos = await movimientosDelRango(page, rango);
      const calculado = totalesDe(movimientos);
      const servidor = await totalesDelServidor(page, rango);
      expect(servidor.ingresos, 'ingresos del API de resumen vs libro').toBe(calculado.ingresos);
      expect(servidor.gastos, 'gastos del API de resumen vs libro').toBe(calculado.gastos);
      await expect.poll(() => numeroDeKpi(page, 'Ingresos'), { message: 'Ingresos' }).toBe(calculado.ingresos);
      await expect.poll(() => numeroDeKpi(page, 'Gastos'), { message: 'Gastos' }).toBe(calculado.gastos);
      await expect
        .poll(() => numeroDeKpi(page, 'Balance del periodo'), { message: 'Balance' })
        .toBe(calculado.ingresos - calculado.gastos);
      await expect.poll(() => numeroDeKpi(page, 'Movimientos'), { message: 'Movimientos' }).toBe(movimientos.length);
      await expect.poll(() => conteoDelResumen(page)).toBe(movimientos.length);
      if (calculado.ingresos > 0) {
        const tasa = Math.round(((calculado.ingresos - calculado.gastos) / calculado.ingresos) * 100);
        await expect.poll(async () => numeroDeKpi(page, 'Tasa de ahorro (%)')).toBe(tasa);
      }
      expect(await kpisRecortados(page), 'KPI con texto recortado').toEqual([]);
      expect((await desbordeHorizontal(page)).scroll).toBeLessThanOrEqual((await desbordeHorizontal(page)).vista + 1);
      expect(await contenedoresDeGraficaConScroll(page)).toEqual([]);
    }
  });

  test('DAS-11 los filtros de cuenta, tipo y categoría cambian cifras y tabla, y quitarlos vuelve al total', async ({
    page,
  }) => {
    await abrirTablero(page);
    await elegirEscala(page, 'Año');
    const rango = rangoDe(hoy(), 'year');
    const todos = await movimientosDelRango(page, rango);
    const total = totalesDe(todos);
    await expect.poll(() => numeroDeKpi(page, 'Gastos')).toBe(total.gastos);

    const deCuenta = todos.filter((m) => m.linkNames.account?.name === nombres.efectivo);
    expect(deCuenta.length).toBeGreaterThan(0);
    await aplicarFiltro(page, 'cuenta', nombres.efectivo);
    const porCuenta = totalesDe(deCuenta);
    await expect.poll(() => numeroDeKpi(page, 'Gastos')).toBe(porCuenta.gastos);
    await expect.poll(() => numeroDeKpi(page, 'Ingresos')).toBe(porCuenta.ingresos);
    await expect.poll(() => numeroDeKpi(page, 'Movimientos')).toBe(deCuenta.length);
    await expect(page).toHaveURL(/cuenta=/);
    await expect.poll(async () => (await descripcionesDeLaTabla(page)).length).toBe(Math.min(15, deCuenta.length));
    await quitarFiltro(page, 'Cuenta');
    await expect.poll(() => numeroDeKpi(page, 'Gastos')).toBe(total.gastos);
    await expect(page).not.toHaveURL(/cuenta=/);

    const deCategoria = todos.filter((m) => m.linkNames.category?.name === nombres.restaurantes);
    await aplicarFiltro(page, 'categoria', nombres.restaurantes);
    const porCategoria = totalesDe(deCategoria);
    await expect.poll(() => numeroDeKpi(page, 'Gastos')).toBe(porCategoria.gastos);
    await expect.poll(() => numeroDeKpi(page, 'Movimientos')).toBe(deCategoria.length);
    await expect(page).toHaveURL(/categoria=/);

    await aplicarFiltro(page, 'cuenta', nombres.efectivo);
    const cruzado = totalesDe(deCategoria.filter((m) => m.linkNames.account?.name === nombres.efectivo));
    await expect.poll(() => numeroDeKpi(page, 'Gastos')).toBe(cruzado.gastos);

    await aplicarFiltro(page, 'cuenta', nombres.corriente);
    await expect.poll(() => numeroDeKpi(page, 'Movimientos')).toBe(0);
    await expect.poll(() => numeroDeKpi(page, 'Gastos')).toBe(0);
    await page.getByRole('button', { name: 'Limpiar filtros' }).click();
    await comprobarEscala(page, 'Mes');
    await expect(page).not.toHaveURL(/escala=|cuenta=|categoria=/);
    const delMes = totalesDe(await movimientosDelRango(page, rangoDe(hoy(), 'month')));
    await expect.poll(() => numeroDeKpi(page, 'Gastos')).toBe(delMes.gastos);
    await expect.poll(() => numeroDeKpi(page, 'Movimientos')).toBe(delMes.movimientos);
    await elegirEscala(page, 'Año');
    await expect.poll(() => numeroDeKpi(page, 'Gastos')).toBe(total.gastos);
    await expect.poll(() => numeroDeKpi(page, 'Movimientos')).toBe(todos.length);

    // La suite completa puede haber creado más cuentas de ahorro. Se contrasta el
    // tipo contra el catálogo real, no solo dos nombres de fixtures anteriores.
    const api = await iniciarApi();
    const cuentas = await api.exigir<{ id: string; name: string; kind: number; isActive: boolean }[]>(
      'GET',
      '/api/v1/accounts',
    );
    const ahorros = new Set(cuentas.filter((c) => c.kind === 3 && c.isActive).map((c) => c.id));
    expect(ahorros.size).toBeGreaterThan(0);
    const cuentasDeAhorro = todos.filter((m) => m.links.account !== null && ahorros.has(m.links.account));
    expect(cuentasDeAhorro.length).toBeGreaterThan(0);
    await aplicarFiltro(page, 'tipo', /Cuentas? de ahorro|Ahorro/i);
    const porTipo = totalesDe(cuentasDeAhorro);
    await expect.poll(() => numeroDeKpi(page, 'Gastos')).toBe(porTipo.gastos);
    await expect.poll(() => numeroDeKpi(page, 'Ingresos')).toBe(porTipo.ingresos);
    await expect(page).toHaveURL(/tipo=savings/);
    await quitarFiltro(page, 'Tipo');
    await expect.poll(() => numeroDeKpi(page, 'Gastos')).toBe(total.gastos);
    await expect(page).not.toHaveURL(/tipo=/);
  });
});

test.describe('Tablero: widgets propios, orden, tipo y KPI con fórmula', () => {
  let tableroId = '';
  const nombreDelTablero = `E2E widgets ${corrida}`;

  test.beforeAll(async () => {
    const api = await iniciarApi();
    const creado = await api.exigir('POST', '/api/v1/dashboards', { name: nombreDelTablero });
    tableroId = creado.id;
  });

  const ruta = () => `dashboard?tablero=${tableroId}`;

  async function personalizar(page: import('@playwright/test').Page) {
    await abrirTablero(page, ruta());
    await page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }).click();
    await expect(page.locator('[data-slot=customize]')).toBeVisible();
  }

  async function esperarGuardado(
    page: import('@playwright/test').Page,
    vigilancia: { marca(): number; exitosasDesde(m: number, p?: RegExp): unknown[] },
    marca: number,
  ) {
    await expect
      .poll(() => vigilancia.exitosasDesde(marca, /PUT .*\/dashboards\//).length, { message: 'guardado del tablero' })
      .toBeGreaterThan(0);
  }

  const tarjetaDeWidget = (page: import('@playwright/test').Page, titulo: string) =>
    page.locator('fin-widget-card', { has: page.getByText(titulo, { exact: true }) }).first();

  async function valorDeFila(page: import('@playwright/test').Page, titulo: string, fila: string) {
    await tarjetaDeWidget(page, titulo).scrollIntoViewIfNeeded();
    const celdas = tarjetaDeWidget(page, titulo).locator('tbody tr', { hasText: fila }).first().locator('td');
    if (!(await celdas.count())) return NaN;
    return numeroDe((await celdas.last().textContent()) ?? '');
  }

  test('DAS-13 crear un widget por el creador lo muestra, sobrevive a recargar y queda en la API', async ({
    page,
    vigilancia,
  }) => {
    await personalizar(page);
    const titulo = `Gasto del periodo ${corrida}`;
    const marca = vigilancia.marca();
    await page.getByRole('button', { name: 'Agregar gráfica' }).click();
    const formulario = dialogo(page);
    await formulario.getByRole('textbox', { name: 'Nombre' }).fill(titulo);
    await elegir(formulario, 'Otros widgets', 'Tabla');
    await elegir(formulario, 'Distribución', 'Media pantalla');
    await formulario.getByRole('button', { name: 'Agregar widget' }).click();
    await expect(formulario).toBeHidden();
    await expect(tarjetaDeWidget(page, titulo)).toBeVisible();
    await esperarGuardado(page, vigilancia, marca);

    const delMes = await movimientosDelRango(page, rangoDe(hoy(), 'month'));
    const restaurantes = totalesDe(delMes.filter((m) => m.linkNames.category?.name === nombres.restaurantes)).gastos;
    expect(restaurantes).toBeGreaterThan(0);
    await expect.poll(() => valorDeFila(page, titulo, nombres.restaurantes)).toBe(restaurantes);

    const diseno = await disenoDelTablero(page, tableroId);
    const guardado = diseno.configs.find((c: { title?: string }) => c.title === titulo);
    expect(guardado, JSON.stringify(diseno.configs)).toBeTruthy();
    expect(guardado).toMatchObject({
      custom: true,
      type: 'table',
      wide: false,
      measure: 'expense',
      dimension: 'category',
    });

    await page.reload();
    await expect(page.locator('fin-kpi').first()).toBeVisible();
    await expect(tarjetaDeWidget(page, titulo)).toBeVisible();
    await expect.poll(() => valorDeFila(page, titulo, nombres.restaurantes)).toBe(restaurantes);
  });

  test('DAS-13 el creador exige nombre y se puede cancelar sin crear nada', async ({ page, vigilancia }) => {
    await personalizar(page);
    const antes = (await disenoDelTablero(page, tableroId)).configs.length;
    const marca = vigilancia.marca();
    await page.getByRole('button', { name: 'Agregar gráfica' }).click();
    const formulario = dialogo(page);
    await formulario.getByRole('button', { name: 'Agregar widget' }).click();
    await expect(formulario).toBeVisible();
    await expect(formulario.getByRole('textbox', { name: 'Nombre' })).toHaveAttribute('aria-invalid', 'true');
    await formulario.getByRole('textbox', { name: 'Nombre' }).fill('No debe existir');
    await formulario.getByRole('button', { name: 'Cancelar' }).click();
    await expect(formulario).toBeHidden();
    await expect(tarjetaDeWidget(page, 'No debe existir')).toHaveCount(0);
    await page.waitForTimeout(1200);
    expect(vigilancia.exitosasDesde(marca, /PUT .*dashboards/)).toHaveLength(0);
    expect((await disenoDelTablero(page, tableroId)).configs).toHaveLength(antes);
  });

  const titulos = (page: import('@playwright/test').Page) => page.locator('fin-widget-card h2').allTextContents();

  test('DAS-14 mover un widget cambia el orden, persiste al recargar y queda en la API', async ({
    page,
    vigilancia,
  }) => {
    await personalizar(page);
    const antes = (await titulos(page)).map((x) => x.trim());
    expect(antes.length).toBeGreaterThan(3);
    const marca = vigilancia.marca();
    await tarjetaDeWidget(page, antes[0]).getByRole('button', { name: 'Mover abajo' }).click();
    await expect.poll(async () => (await titulos(page)).map((x) => x.trim()).slice(0, 2)).toEqual([antes[1], antes[0]]);
    await esperarGuardado(page, vigilancia, marca);
    const enApi = (await disenoDelTablero(page, tableroId)).widgets.map((w: { id: string }) => w.id);
    expect(enApi.slice(0, 2)).toEqual(['categories', 'flow']);

    await page.reload();
    await expect(page.locator('fin-kpi').first()).toBeVisible();
    await expect.poll(async () => (await titulos(page)).map((x) => x.trim()).slice(0, 2)).toEqual([antes[1], antes[0]]);

    await personalizar(page);
    const marcaDos = vigilancia.marca();
    await tarjetaDeWidget(page, antes[0]).getByRole('button', { name: 'Mover arriba' }).click();
    await expect.poll(async () => (await titulos(page)).map((x) => x.trim()).slice(0, 2)).toEqual([antes[0], antes[1]]);
    await esperarGuardado(page, vigilancia, marcaDos);
    expect((await disenoDelTablero(page, tableroId)).widgets.slice(0, 2).map((w: { id: string }) => w.id)).toEqual([
      'flow',
      'categories',
    ]);
  });

  test('DAS-14 cambiar el tipo de gráfica de un widget persiste al recargar y queda en la API', async ({
    page,
    vigilancia,
  }) => {
    await personalizar(page);
    const titulo = 'Ingresos en el tiempo';
    const tarjeta = tarjetaDeWidget(page, titulo);
    await tarjeta.scrollIntoViewIfNeeded();
    const marca = vigilancia.marca();
    await elegir(tarjeta, 'Tipo de visualización', 'Barras horizontales');
    await esperarGuardado(page, vigilancia, marca);
    const configs = (await disenoDelTablero(page, tableroId)).configs;
    expect(configs.find((c: { id: string }) => c.id === 'g-line')).toMatchObject({ id: 'g-line', type: 'barH' });

    await personalizar(page);
    const recargada = tarjetaDeWidget(page, titulo);
    await recargada.scrollIntoViewIfNeeded();
    await expect(recargada.locator('[data-slot=select-trigger][aria-label^="Tipo de visualización"]')).toContainText(
      'Barras horizontales',
    );
  });

  test('DAS-14 ocultar un widget y volver a mostrarlo persiste al recargar y queda en la API', async ({
    page,
    vigilancia,
  }) => {
    await personalizar(page);
    const titulo = 'Mapa de árbol de gastos';
    await tarjetaDeWidget(page, titulo).scrollIntoViewIfNeeded();
    const marca = vigilancia.marca();
    await tarjetaDeWidget(page, titulo).getByRole('button', { name: 'Ocultar' }).click();
    await expect(tarjetaDeWidget(page, titulo)).toHaveCount(0);
    await expect(
      page.locator('[data-slot=customize]').getByRole('button', { name: `Mostrar ${titulo}` }),
    ).toBeVisible();
    await esperarGuardado(page, vigilancia, marca);
    expect((await disenoDelTablero(page, tableroId)).hidden).toContain('g-treemap');

    await abrirTablero(page, ruta());
    await expect(page.locator('fin-widget-card h2', { hasText: 'Cascada del saldo neto' })).toHaveCount(1);
    await expect(page.locator('fin-widget-card h2', { hasText: titulo })).toHaveCount(0);

    await personalizar(page);
    const marcaDos = vigilancia.marca();
    await page
      .locator('[data-slot=customize]')
      .getByRole('button', { name: `Mostrar ${titulo}` })
      .click();
    await expect(tarjetaDeWidget(page, titulo)).toHaveCount(1);
    await esperarGuardado(page, vigilancia, marcaDos);
    expect((await disenoDelTablero(page, tableroId)).hidden ?? []).not.toContain('g-treemap');
    await abrirTablero(page, ruta());
    await expect(page.locator('fin-widget-card h2', { hasText: titulo })).toHaveCount(1);
  });

  test('DAS-14 editar la dimensión y la métrica de un widget persiste al recargar y queda en la API', async ({
    page,
    vigilancia,
  }) => {
    await personalizar(page);
    const titulo = 'Movimientos por categoría';
    const tarjeta = tarjetaDeWidget(page, titulo);
    await tarjeta.scrollIntoViewIfNeeded();
    const marca = vigilancia.marca();
    await elegir(tarjeta, 'Dimensión', 'Cuenta o tarjeta');
    await elegir(tarjeta, 'Métrica', /^Gasto$/);
    await esperarGuardado(page, vigilancia, marca);
    await expect
      .poll(async () =>
        (await disenoDelTablero(page, tableroId)).configs.find((c: { id: string }) => c.id === 'g-barh'),
      )
      .toMatchObject({ dimension: 'account', measure: 'expense' });

    await personalizar(page);
    const recargada = tarjetaDeWidget(page, titulo);
    await recargada.scrollIntoViewIfNeeded();
    await expect(recargada.locator('[data-slot=select-trigger][aria-label^="Dimensión"]')).toContainText(
      'Cuenta o tarjeta',
    );
    await expect(recargada.locator('[data-slot=select-trigger][aria-label^="Métrica"]')).toContainText('Gasto');
  });

  test('DAS-14 los cambios del tablero principal viajan al servidor y los ve una sesión limpia', async ({
    page,
    browser,
    vigilancia,
  }) => {
    await abrirTablero(page);
    await page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }).click();
    try {
      const marca = vigilancia.marca();
      await page
        .locator('fin-widget-card', { has: page.getByRole('heading', { name: 'Evolución del gasto' }) })
        .getByRole('button', { name: 'Ocultar' })
        .click();
      await expect(page.locator('fin-widget-card h2', { hasText: 'Evolución del gasto' })).toHaveCount(0);
      await expect
        .poll(() => vigilancia.exitosasDesde(marca, /PUT .*preferences\/dashboard-layout/).length)
        .toBeGreaterThan(0);
      await expect
        .poll(
          async () =>
            JSON.parse(
              (await (await page.request.get(`${apiUrl}/api/v1/preferences`)).json()).dashboardLayoutJson ?? '{}',
            ).hidden,
        )
        .toContain('trend');

      const limpio = await contextoCon(browser, estadoPropietario);
      try {
        const otra = await limpio.newPage();
        await abrirTablero(otra);
        await expect(otra.locator('fin-widget-card h2', { hasText: 'Gastos por categoría' })).toHaveCount(1);
        await expect(otra.locator('fin-widget-card h2', { hasText: 'Evolución del gasto' })).toHaveCount(0);
        await otra.close();
      } finally {
        await limpio.close();
      }
    } finally {
      const marcaRestablecer = vigilancia.marca();
      await page.getByRole('button', { name: 'Restablecer diseño' }).click();
      await expect
        .poll(() => vigilancia.exitosasDesde(marcaRestablecer, /PUT .*preferences\/dashboard-layout/).length)
        .toBeGreaterThan(0);
      await expect
        .poll(async () => (await (await page.request.get(`${apiUrl}/api/v1/preferences`)).json()).dashboardLayoutJson)
        .toBeNull();
      await expect(page.locator('fin-widget-card h2', { hasText: 'Evolución del gasto' })).toHaveCount(1);
    }
  });
});

test.describe('Tablero: indicadores propios con fórmula', () => {
  let tableroId = '';

  test.beforeAll(async () => {
    const api = await iniciarApi();
    tableroId = (await api.exigir('POST', '/api/v1/dashboards', { name: `E2E indicadores ${corrida}` })).id;
  });

  const ruta = () => `dashboard?tablero=${tableroId}`;

  test('DAS-15 un indicador propio con filtro y fórmula muestra el valor correcto, persiste y se puede borrar', async ({
    page,
    vigilancia,
  }) => {
    const etiqueta = `Restaurantes por día ${corrida}`;
    const etiquetaDos = `Gasto en restaurantes ${corrida}`;
    const mes = rangoDe(hoy(), 'month');
    const delMes = await movimientosDelRango(page, mes);
    const restaurantes = totalesDe(delMes.filter((m) => m.linkNames.category?.name === nombres.restaurantes)).gastos;
    expect(restaurantes).toBeGreaterThan(0);
    const dias =
      Math.round((Date.parse(`${mes.end}T12:00:00Z`) - Date.parse(`${mes.start}T12:00:00Z`)) / 86_400_000) + 1;

    await abrirTablero(page, ruta());
    await page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }).click();
    const crearIndicador = async (nombre: string, metrica: string | RegExp) => {
      await page.locator('[data-slot=customize]').getByRole('button', { name: 'Crear indicador' }).click();
      const formulario = dialogo(page);
      await formulario.getByRole('textbox', { name: 'Nombre' }).fill(nombre);
      await elegir(formulario, 'Medir solo sobre', 'Categoría');
      await elegir(formulario, 'Valor', nombres.restaurantes);
      await elegir(formulario, 'Métrica del indicador', metrica);
      const marca = vigilancia.marca();
      await formulario.getByRole('button', { name: 'Agregar indicador' }).click();
      await expect(formulario).toBeHidden();
      await expect.poll(() => vigilancia.exitosasDesde(marca, /PUT .*\/dashboards\//).length).toBeGreaterThan(0);
    };

    await crearIndicador(etiqueta, 'Gasto promedio diario');
    await expect.poll(() => numeroDeKpi(page, etiqueta)).toBeCloseTo(restaurantes / dias, 0);
    await crearIndicador(etiquetaDos, /^Gasto$/);
    await expect.poll(() => numeroDeKpi(page, etiquetaDos)).toBe(restaurantes);

    const definiciones = (await disenoDelTablero(page, tableroId)).definitions;
    expect(definiciones.find((d: { label: string }) => d.label === etiqueta)).toMatchObject({
      formula: 'dailyExpense',
      filter: { dimension: 'category', value: nombres.restaurantes },
    });
    expect(definiciones.find((d: { label: string }) => d.label === etiquetaDos)).toMatchObject({
      formula: 'expense',
      filter: { dimension: 'category', value: nombres.restaurantes },
    });

    await abrirTablero(page, ruta());
    await expect.poll(() => numeroDeKpi(page, etiquetaDos)).toBe(restaurantes);
    expect(await kpisRecortados(page)).toEqual([]);

    await page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }).click();
    const marcaBorrado = vigilancia.marca();
    await etiquetaDeKpi(page, etiquetaDos)
      .locator('xpath=ancestor::fin-flow-item[1]')
      .getByRole('button', { name: 'Eliminar indicador' })
      .click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar', exact: true }).click();
    await expect(etiquetaDeKpi(page, etiquetaDos)).toHaveCount(0);
    await expect.poll(() => vigilancia.exitosasDesde(marcaBorrado, /PUT .*\/dashboards\//).length).toBeGreaterThan(0);
    const restantes = (await disenoDelTablero(page, tableroId)).definitions.map((d: { label: string }) => d.label);
    expect(restantes).not.toContain(etiquetaDos);
    expect(restantes).toContain(etiqueta);
    await abrirTablero(page, ruta());
    await expect(etiquetaDeKpi(page, etiquetaDos)).toHaveCount(0);
    await expect(etiquetaDeKpi(page, etiqueta)).toBeVisible();
  });

  test('DAS-15 no se puede crear un indicador sin nombre ni con un filtro sin valor', async ({ page, vigilancia }) => {
    await abrirTablero(page, ruta());
    await page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }).click();
    const antes = (await disenoDelTablero(page, tableroId)).definitions.length;
    const marca = vigilancia.marca();
    await page.locator('[data-slot=customize]').getByRole('button', { name: 'Crear indicador' }).click();
    const formulario = dialogo(page);
    await formulario.getByRole('button', { name: 'Agregar indicador' }).click();
    await expect(formulario).toBeVisible();
    await formulario.getByRole('textbox', { name: 'Nombre' }).fill('Sin valor de filtro');
    await elegir(formulario, 'Medir solo sobre', 'Categoría');
    await formulario.getByRole('button', { name: 'Agregar indicador' }).click();
    await expect(formulario).toBeVisible();
    await formulario.getByRole('button', { name: 'Cancelar' }).click();
    await expect(etiquetaDeKpi(page, 'Sin valor de filtro')).toHaveCount(0);
    await page.waitForTimeout(1200);
    expect(vigilancia.exitosasDesde(marca, /PUT .*dashboards/)).toHaveLength(0);
    expect((await disenoDelTablero(page, tableroId)).definitions).toHaveLength(antes);
  });
});

test.describe('Tablero: indicadores ocultos y campos de los creadores', () => {
  let tableroId = '';

  test.beforeAll(async () => {
    const api = await iniciarApi();
    tableroId = (await api.exigir('POST', '/api/v1/dashboards', { name: `E2E ocultos ${corrida}` })).id;
  });

  type Pagina = import('@playwright/test').Page;
  type Vigilante = { marca(): number; exitosasDesde(m: number, p?: RegExp): unknown[] };

  const ruta = () => `dashboard?tablero=${tableroId}`;
  const etiquetasDeKpi = (page: Pagina) =>
    page
      .locator('fin-kpi')
      .evaluateAll((kpis) => kpis.map((kpi) => kpi.querySelector('[data-slot=kpi-label]')?.textContent?.trim() ?? ''));
  const panel = (page: Pagina) => page.locator('[data-slot=customize]');
  const tarjetaDeKpi = (page: Pagina, etiqueta: string) =>
    etiquetaDeKpi(page, etiqueta).locator('xpath=ancestor::fin-flow-item[1]');

  async function personalizar(page: Pagina) {
    await abrirTablero(page, ruta());
    await page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }).click();
    await expect(panel(page)).toBeVisible();
  }

  async function ocultarYMostrar(page: Pagina, vigilancia: Vigilante, etiqueta: string, idEnDiseno: string) {
    await personalizar(page);
    await expect(panel(page).getByRole('button', { name: `Mostrar ${etiqueta}` })).toHaveCount(0);
    const antes = await etiquetasDeKpi(page);
    expect(antes.indexOf(etiqueta)).toBeGreaterThanOrEqual(0);

    const marca = vigilancia.marca();
    await tarjetaDeKpi(page, etiqueta).getByRole('button', { name: 'Quitar indicador' }).click();
    await expect(etiquetaDeKpi(page, etiqueta)).toHaveCount(0);
    await expect(panel(page).getByRole('button', { name: `Mostrar ${etiqueta}` })).toBeVisible();
    await expect.poll(() => vigilancia.exitosasDesde(marca, /PUT .*\/dashboards\//).length).toBeGreaterThan(0);
    const oculto = await disenoDelTablero(page, tableroId);
    expect(oculto.hidden).toContain(idEnDiseno);
    expect(oculto.definitions ?? [{ label: etiqueta }]).toEqual(
      expect.arrayContaining([expect.objectContaining({ label: etiqueta })]),
    );

    await personalizar(page);
    await expect(etiquetaDeKpi(page, etiqueta)).toHaveCount(0);
    await expect(panel(page).getByRole('button', { name: `Mostrar ${etiqueta}` })).toBeVisible();

    const marcaDos = vigilancia.marca();
    await panel(page)
      .getByRole('button', { name: `Mostrar ${etiqueta}` })
      .click();
    await expect(etiquetaDeKpi(page, etiqueta)).toBeVisible();
    expect(await etiquetasDeKpi(page)).toEqual(antes);
    await expect.poll(() => vigilancia.exitosasDesde(marcaDos, /PUT .*\/dashboards\//).length).toBeGreaterThan(0);
    expect((await disenoDelTablero(page, tableroId)).hidden ?? []).not.toContain(idEnDiseno);
    await expect(panel(page).getByRole('button', { name: `Mostrar ${etiqueta}` })).toHaveCount(0);

    await personalizar(page);
    expect(await etiquetasDeKpi(page)).toEqual(antes);
  }

  test('DAS-14b quitar un indicador precargado lo oculta, se puede mostrar en su lugar y persiste al recargar', async ({
    page,
    vigilancia,
  }) => {
    await ocultarYMostrar(page, vigilancia, 'Promedio por movimiento', 'custom:k-average');
  });

  test('DAS-14b quitar un indicador fijo lo oculta y se puede mostrar en su lugar', async ({ page, vigilancia }) => {
    await ocultarYMostrar(page, vigilancia, 'Ingresos', 'fixed:ingresos');
  });

  test('DAS-14b un indicador oculto y un widget oculto conviven en la lista del panel', async ({ page }) => {
    await personalizar(page);
    await tarjetaDeKpi(page, 'Promedio por movimiento').getByRole('button', { name: 'Quitar indicador' }).click();
    await page
      .locator('fin-widget-card', { has: page.getByRole('heading', { name: 'Flujo de caja' }) })
      .getByRole('button', { name: 'Ocultar' })
      .click();
    await expect(panel(page).getByRole('button', { name: /^Mostrar / })).toHaveCount(2);
    await panel(page).getByRole('button', { name: 'Mostrar Promedio por movimiento' }).click();
    await panel(page).getByRole('button', { name: 'Mostrar Flujo de caja' }).click();
    await expect(panel(page).getByRole('button', { name: 'Mostrar Promedio por movimiento' })).toHaveCount(0);
    await expect(panel(page).getByRole('button', { name: 'Mostrar Flujo de caja' })).toHaveCount(0);
  });

  test('DAS-14b un indicador creado por la persona se puede ocultar o eliminar con confirmación', async ({ page }) => {
    const etiqueta = `Indicador propio ${corrida}`;
    await personalizar(page);
    await panel(page).getByRole('button', { name: 'Crear indicador' }).click();
    const formulario = dialogo(page);
    await formulario.getByLabel('Nombre').fill(etiqueta);
    await formulario.getByRole('button', { name: 'Agregar indicador' }).click();
    await expect(etiquetaDeKpi(page, etiqueta)).toBeVisible();
    await expect.poll(async () => (await disenoDelTablero(page, tableroId)).definitions?.length).toBeGreaterThan(0);

    await tarjetaDeKpi(page, etiqueta).getByRole('button', { name: 'Quitar indicador' }).click();
    await expect(panel(page).getByRole('button', { name: `Mostrar ${etiqueta}` })).toBeVisible();
    await panel(page)
      .getByRole('button', { name: `Mostrar ${etiqueta}` })
      .click();

    await tarjetaDeKpi(page, etiqueta).getByRole('button', { name: 'Eliminar indicador' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click();
    await expect(etiquetaDeKpi(page, etiqueta)).toBeVisible();
    await tarjetaDeKpi(page, etiqueta).getByRole('button', { name: 'Eliminar indicador' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar', exact: true }).click();
    await expect(etiquetaDeKpi(page, etiqueta)).toHaveCount(0);
    await expect(panel(page).getByRole('button', { name: `Mostrar ${etiqueta}` })).toHaveCount(0);
    await expect
      .poll(async () =>
        ((await disenoDelTablero(page, tableroId)).definitions as { label: string }[]).map((d) => d.label),
      )
      .not.toContain(etiqueta);
    await personalizar(page);
    await expect(etiquetaDeKpi(page, etiqueta)).toHaveCount(0);
  });

  test('DAS-14b los campos de los creadores de indicador y de widget tienen nombre accesible igual a su etiqueta', async ({
    page,
  }) => {
    await personalizar(page);
    await panel(page).getByRole('button', { name: 'Crear indicador' }).click();
    const indicador = dialogo(page);
    await expect(indicador.getByLabel('Nombre')).toBeVisible();
    await expect(indicador.getByRole('textbox', { name: 'Nombre' })).toBeVisible();
    await expect(indicador.getByRole('combobox', { name: /^Medir solo sobre/ })).toBeVisible();
    await expect(indicador.getByRole('combobox', { name: /^Métrica/ })).toBeVisible();
    expect(await analizarAxe(page)).toEqual([]);
    await indicador.getByRole('button', { name: 'Cancelar' }).click();

    await panel(page).getByRole('button', { name: 'Agregar gráfica' }).click();
    const widget = dialogo(page);
    await expect(widget.getByLabel('Nombre')).toBeVisible();
    await expect(widget.getByRole('textbox', { name: 'Nombre' })).toBeVisible();
    await expect(widget.getByRole('combobox', { name: /^Distribución/ })).toBeVisible();
    await expect(widget.getByRole('combobox', { name: /^Otros widgets/ })).toBeVisible();
    await elegir(widget, 'Otros widgets', 'Tabla');
    await expect(widget.getByRole('combobox', { name: /^Dimensión \(eje\)/ })).toBeVisible();
    await expect(widget.getByRole('combobox', { name: /^Métrica \(valor\)/ })).toBeVisible();
    expect(await analizarAxe(page)).toEqual([]);
  });
});

test.describe('Tablero: varios tableros', () => {
  let tableroId = '';
  const nombreInicial = `E2E enlace ${corrida}`;

  test.beforeAll(async () => {
    const api = await iniciarApi();
    tableroId = (await api.exigir('POST', '/api/v1/dashboards', { name: nombreInicial })).id;
  });

  test('DAS-16 abrir el enlace de un tablero lo muestra sin perder el parámetro de la URL ni navegar de más', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const registro: string[] = [];
      (window as unknown as { __navegaciones: string[] }).__navegaciones = registro;
      const reemplazar = history.replaceState.bind(history);
      history.replaceState = (estado, titulo, url) => {
        reemplazar(estado, titulo, url);
        registro.push(location.href);
      };
    });
    await abrirTablero(page, `dashboard?tablero=${tableroId}`);
    await expect(page.getByRole('combobox', { name: /^Tablero/ })).toContainText(nombreInicial);
    await page.waitForTimeout(1500);
    const navegaciones = await page.evaluate(() => (window as unknown as { __navegaciones: string[] }).__navegaciones);
    expect(navegaciones.filter((url) => !url.includes(`tablero=${tableroId}`))).toEqual([]);
    await expect(page).toHaveURL(new RegExp(`tablero=${tableroId}`));
  });

  const nombreA = `E2E tablero A ${corrida}`;
  const nombreRenombrado = `E2E tablero renombrado ${corrida}`;
  const nombreB = `E2E tablero B ${corrida}`;
  let idA = '';

  const selector = (page: import('@playwright/test').Page) => page.getByRole('combobox', { name: /^Tablero/ });
  const guardarPanel = (page: import('@playwright/test').Page) =>
    page.getByRole('button', { name: 'Guardar', exact: true }).click();
  const encabezados = (page: import('@playwright/test').Page) => page.locator('fin-widget-card h2');

  test('DAS-16 crear un tablero por la UI lo deja en la API, abierto y con la URL propia', async ({
    page,
    vigilancia,
  }) => {
    await abrirTablero(page);
    const marca = vigilancia.marca();
    await page.getByRole('button', { name: 'Nuevo tablero' }).click();
    await page.getByRole('textbox', { name: 'Nombre del tablero' }).fill(nombreA);
    await guardarPanel(page);
    await expect.poll(() => vigilancia.exitosasDesde(marca, /POST .*\/dashboards$/).length).toBeGreaterThan(0);
    await expect(selector(page)).toContainText(nombreA);
    const creado = (await tablerosDelUsuario(page)).find((x) => x.name === nombreA);
    expect(creado).toMatchObject({ isMine: true, isPinned: false, sharedWith: [] });
    idA = creado.id;
    await expect(page).toHaveURL(new RegExp(`tablero=${idA}`));
    await page.reload();
    await expect(selector(page)).toContainText(nombreA);
  });

  test('DAS-16 el nombre del tablero es obligatorio: el API lo rechaza y la pantalla lo avisa', async ({
    page,
    vigilancia,
  }) => {
    await abrirTablero(page);
    const antes = (await tablerosDelUsuario(page)).length;
    const marca = vigilancia.marca();
    await page.getByRole('button', { name: 'Nuevo tablero' }).click();
    await page.getByRole('textbox', { name: 'Nombre del tablero' }).fill('    ');
    await guardarPanel(page);
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Nombre del tablero' })).toBeVisible();
    const envios = vigilancia
      .escriturasDesde(marca)
      .filter((e) => /POST .*\/dashboards$/.test(`${e.metodo} ${e.ruta}`));
    expect(envios.length).toBeGreaterThan(0);
    expect(envios.every((e) => e.estado === 400)).toBe(true);
    expect(await tablerosDelUsuario(page)).toHaveLength(antes);
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Nombre del tablero' })).toHaveCount(0);
    vigilancia.aceptarErroresEsperados();
  });

  test('DAS-16 cada tablero conserva su propio diseño al cambiar entre ellos y al recargar', async ({
    page,
    vigilancia,
  }) => {
    await abrirTablero(page, `dashboard?tablero=${idA}`);
    await page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }).click();
    const marca = vigilancia.marca();
    await page
      .locator('fin-widget-card', { has: page.getByRole('heading', { name: 'Flujo de caja' }) })
      .getByRole('button', { name: 'Ocultar' })
      .click();
    await expect(encabezados(page).filter({ hasText: 'Flujo de caja' })).toHaveCount(0);
    await expect.poll(() => vigilancia.exitosasDesde(marca, /PUT .*\/dashboards\//).length).toBeGreaterThan(0);
    expect((await disenoDelTablero(page, idA)).hidden).toContain('flow');

    await elegir(page.locator('body'), 'Tablero', 'Principal');
    await expect(page).not.toHaveURL(/tablero=/);
    await expect(encabezados(page).filter({ hasText: 'Flujo de caja' })).toHaveCount(1);

    await elegir(page.locator('body'), 'Tablero', nombreA);
    await expect(page).toHaveURL(new RegExp(`tablero=${idA}`));
    await expect(encabezados(page).filter({ hasText: 'Flujo de caja' })).toHaveCount(0);

    await page.reload();
    await expect(page.locator('fin-kpi').first()).toBeVisible();
    await expect(selector(page)).toContainText(nombreA);
    await expect(encabezados(page).filter({ hasText: 'Flujo de caja' })).toHaveCount(0);
    await expect(encabezados(page).filter({ hasText: 'Gastos por categoría' })).toHaveCount(1);
  });

  test('DAS-16 renombrar y fijar un tablero se guarda en la API y sobrevive a recargar', async ({
    page,
    vigilancia,
  }) => {
    await abrirTablero(page, `dashboard?tablero=${idA}`);
    const marca = vigilancia.marca();
    await page.getByRole('button', { name: 'Renombrar' }).click();
    await expect(page.getByRole('textbox', { name: 'Nombre del tablero' })).toHaveValue(nombreA);
    await page.getByRole('textbox', { name: 'Nombre del tablero' }).fill(nombreRenombrado);
    await guardarPanel(page);
    await expect.poll(() => vigilancia.exitosasDesde(marca, /PUT .*\/dashboards\//).length).toBeGreaterThan(0);
    await expect(selector(page)).toContainText(nombreRenombrado);
    const renombrado = await leerTablero(page, idA);
    expect(renombrado.name).toBe(nombreRenombrado);
    expect(JSON.parse(renombrado.layoutJson).hidden).toContain('flow');

    const marcaFijar = vigilancia.marca();
    await page.getByRole('button', { name: 'Fijar en el menú' }).click();
    await expect.poll(() => vigilancia.exitosasDesde(marcaFijar, /PUT .*\/dashboards\//).length).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: 'Quitar del menú' })).toHaveAttribute('aria-pressed', 'true');
    expect((await leerTablero(page, idA)).isPinned).toBe(true);

    await page.reload();
    await expect(selector(page)).toContainText(nombreRenombrado);
    await expect(page.getByRole('button', { name: 'Quitar del menú' })).toBeVisible();
  });

  test('DAS-16 un tablero nuevo puede partir del diseño del actual y se borra con confirmación', async ({
    page,
    vigilancia,
  }) => {
    await abrirTablero(page, `dashboard?tablero=${idA}`);
    const marca = vigilancia.marca();
    await page.getByRole('button', { name: 'Nuevo tablero' }).click();
    await page.getByRole('textbox', { name: 'Nombre del tablero' }).fill(nombreB);
    await guardarPanel(page);
    await expect.poll(() => vigilancia.exitosasDesde(marca, /POST .*\/dashboards$/).length).toBeGreaterThan(0);
    await expect(selector(page)).toContainText(nombreB);
    const b = (await tablerosDelUsuario(page)).find((x) => x.name === nombreB);
    expect(JSON.parse((await leerTablero(page, b.id)).layoutJson).hidden).toContain('flow');
    await expect(encabezados(page).filter({ hasText: 'Flujo de caja' })).toHaveCount(0);

    const marcaBorrado = vigilancia.marca();
    await page.getByRole('button', { name: 'Borrar tablero' }).click();
    await expect(page.getByRole('alertdialog')).toContainText(nombreB);
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click();
    expect((await tablerosDelUsuario(page)).some((x) => x.id === b.id)).toBe(true);

    await page.getByRole('button', { name: 'Borrar tablero' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Borrar tablero' }).click();
    await expect
      .poll(() => vigilancia.exitosasDesde(marcaBorrado, /DELETE .*\/dashboards\//).length)
      .toBeGreaterThan(0);
    await expect(selector(page)).toContainText('Principal');
    await expect(page).not.toHaveURL(/tablero=/);
    expect((await tablerosDelUsuario(page)).some((x) => x.id === b.id)).toBe(false);
    expect((await tablerosDelUsuario(page)).some((x) => x.id === idA)).toBe(true);
    const ausente = await page.request.get(`${apiUrl}/api/v1/dashboards/${b.id}`);
    expect(ausente.status()).toBe(404);
    vigilancia.aceptarErroresEsperados();

    await page.reload();
    await expect(selector(page)).toContainText('Principal');
  });

  test('DAS-16 al llegar al máximo de tableros el API rechaza otro y la pantalla muestra el motivo', async ({
    page,
    vigilancia,
  }) => {
    const api = await iniciarApi();
    const existentes = (await api.exigir('GET', '/api/v1/dashboards')) as { id: string }[];
    const rellenos: string[] = [];
    for (let i = existentes.length; i < 20; i += 1)
      rellenos.push((await api.exigir('POST', '/api/v1/dashboards', { name: `E2E relleno ${i} ${corrida}` })).id);
    try {
      expect(await tablerosDelUsuario(page)).toHaveLength(20);
      await abrirTablero(page);
      const marca = vigilancia.marca();
      await page.getByRole('button', { name: 'Nuevo tablero' }).click();
      await page.getByRole('textbox', { name: 'Nombre del tablero' }).fill(`E2E exceso ${corrida}`);
      await guardarPanel(page);
      await expect(page.getByRole('alert').filter({ hasText: /hasta 20 tableros/ })).toBeVisible();
      expect(vigilancia.escriturasDesde(marca).map((e) => e.estado)).toContain(400);
      expect(await tablerosDelUsuario(page)).toHaveLength(20);
      vigilancia.aceptarErroresEsperados();
    } finally {
      for (const id of rellenos) await api.llamar('DELETE', `/api/v1/dashboards/${id}`);
    }
  });
});

test.describe('Tablero: un tablero nuevo es independiente', () => {
  type Pagina = import('@playwright/test').Page;
  type Vigilante = { marca(): number; exitosasDesde(m: number, p?: RegExp): unknown[] };

  const nombreVacioA = `E2E vacío A ${corrida}`;
  const nombreVacioB = `E2E vacío B ${corrida}`;
  const nombreCopia = `E2E copia ${corrida}`;
  const kpisFijos = ['Balance del periodo', 'Ingresos', 'Gastos', 'Movimientos'];
  const creados: string[] = [];

  test.afterAll(async () => {
    const api = await iniciarApi();
    for (const id of creados) await api.llamar('DELETE', `/api/v1/dashboards/${id}`);
  });

  const etiquetasDeKpi = (page: Pagina) =>
    page
      .locator('fin-kpi')
      .evaluateAll((kpis) =>
        kpis.map((kpi) => kpi.querySelector('[data-slot=kpi-label]')?.textContent?.trim() ?? '').sort(),
      );
  const tarjetas = (page: Pagina) => page.locator('fin-widget-card');
  const panel = (page: Pagina) => page.locator('[data-slot=customize]');

  async function crearTablero(page: Pagina, vigilancia: Vigilante, nombre: string, copiar: boolean): Promise<string> {
    const marca = vigilancia.marca();
    await page.getByRole('button', { name: 'Nuevo tablero' }).click();
    await page.getByRole('textbox', { name: 'Nombre del tablero' }).fill(nombre);
    await page
      .getByRole('radio', { name: copiar ? 'Empezar con el diseño del tablero actual' : 'Tablero vacío', exact: true })
      .check();
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect.poll(() => vigilancia.exitosasDesde(marca, /POST .*\/dashboards$/).length).toBeGreaterThan(0);
    await expect(page.getByRole('combobox', { name: /^Tablero/ })).toContainText(nombre);
    const creado = (await tablerosDelUsuario(page)).find((x) => x.name === nombre);
    creados.push(creado.id);
    return creado.id as string;
  }

  async function agregarWidget(page: Pagina, vigilancia: Vigilante, titulo: string) {
    if (!(await panel(page).isVisible()))
      await page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }).click();
    const marca = vigilancia.marca();
    await page.getByRole('button', { name: 'Agregar gráfica' }).click();
    const formulario = dialogo(page);
    await formulario.getByRole('textbox', { name: 'Nombre' }).fill(titulo);
    await elegir(formulario, 'Otros widgets', 'Tabla');
    await formulario.getByRole('button', { name: 'Agregar widget' }).click();
    await expect(formulario).toBeHidden();
    await expect(tarjetas(page).filter({ hasText: titulo })).toHaveCount(1);
    await expect.poll(() => vigilancia.exitosasDesde(marca, /PUT .*\/dashboards\//).length).toBeGreaterThan(0);
  }

  async function esperarVacio(page: Pagina) {
    await expect(page.locator('fin-kpi').first()).toBeVisible();
    expect(await etiquetasDeKpi(page)).toEqual([...kpisFijos].sort());
    await expect(tarjetas(page)).toHaveCount(0);
  }

  let idVacioA = '';
  let idVacioB = '';
  const tituloEnA = `Tabla solo de A ${corrida}`;
  const tituloEnB = `Tabla solo de B ${corrida}`;
  const indicadorEnB = `Indicador solo de B ${corrida}`;

  test('DAS-16 independiente: un tablero nuevo sin copia nace vacío: solo los indicadores fijos, sin gráficas ni tablas', async ({
    page,
    vigilancia,
  }) => {
    await abrirTablero(page);
    await expect(tarjetas(page).first()).toBeVisible();
    idVacioA = await crearTablero(page, vigilancia, nombreVacioA, false);
    await esperarVacio(page);

    const diseno = await disenoDelTablero(page, idVacioA);
    expect(diseno?.definitions ?? []).toEqual([]);
    expect(diseno?.hidden ?? []).toEqual([]);
    expect(diseno?.reports ?? []).toEqual([]);
    expect(diseno?.configs ?? []).toEqual([]);

    await page.reload();
    await esperarVacio(page);
    await page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }).click();
    await expect(panel(page)).toContainText('Todos visibles');
  });

  test('DAS-16 independiente: editar un tablero nuevo no cambia otro tablero ni la API del otro, y viceversa', async ({
    page,
    vigilancia,
  }) => {
    await abrirTablero(page, `dashboard?tablero=${idVacioA}`);
    await esperarVacio(page);
    const disenoAAntes = await leerTablero(page, idVacioA);

    await abrirTablero(page);
    idVacioB = await crearTablero(page, vigilancia, nombreVacioB, false);
    await esperarVacio(page);
    await agregarWidget(page, vigilancia, tituloEnB);
    expect(await leerTablero(page, idVacioA)).toEqual(disenoAAntes);
    expect(JSON.stringify(await disenoDelTablero(page, idVacioB))).toContain(tituloEnB);

    const marca = vigilancia.marca();
    await panel(page).getByRole('button', { name: 'Crear indicador' }).click();
    const formulario = dialogo(page);
    await formulario.getByRole('textbox', { name: 'Nombre' }).fill(indicadorEnB);
    await elegir(formulario, 'Métrica del indicador', 'Promedio por movimiento');
    await formulario.getByRole('button', { name: 'Agregar indicador' }).click();
    await expect(formulario).toBeHidden();
    await expect.poll(() => vigilancia.exitosasDesde(marca, /PUT .*\/dashboards\//).length).toBeGreaterThan(0);
    await expect(etiquetaDeKpi(page, indicadorEnB)).toBeVisible();
    expect(await leerTablero(page, idVacioA)).toEqual(disenoAAntes);

    await abrirTablero(page, `dashboard?tablero=${idVacioA}`);
    await esperarVacio(page);
    await expect(etiquetaDeKpi(page, indicadorEnB)).toHaveCount(0);

    await agregarWidget(page, vigilancia, tituloEnA);
    await abrirTablero(page, `dashboard?tablero=${idVacioB}`);
    await expect(tarjetas(page).filter({ hasText: tituloEnB })).toHaveCount(1);
    await expect(tarjetas(page).filter({ hasText: tituloEnA })).toHaveCount(0);
    await expect(tarjetas(page)).toHaveCount(1);
    await expect(etiquetaDeKpi(page, indicadorEnB)).toBeVisible();
    expect(JSON.stringify(await disenoDelTablero(page, idVacioB))).not.toContain(tituloEnA);

    await abrirTablero(page, `dashboard?tablero=${idVacioA}`);
    await expect(tarjetas(page).filter({ hasText: tituloEnA })).toHaveCount(1);
    await expect(tarjetas(page)).toHaveCount(1);
    await expect(etiquetaDeKpi(page, indicadorEnB)).toHaveCount(0);
    expect(JSON.stringify(await disenoDelTablero(page, idVacioA))).not.toContain(tituloEnB);
  });

  test('DAS-16 independiente: un tablero nuevo con copia es igual al origen y editarlo no cambia al origen', async ({
    page,
    vigilancia,
  }) => {
    await abrirTablero(page, `dashboard?tablero=${idVacioB}`);
    await expect(tarjetas(page).filter({ hasText: tituloEnB })).toHaveCount(1);
    const origen = await disenoDelTablero(page, idVacioB);
    const idCopia = await crearTablero(page, vigilancia, nombreCopia, true);
    await expect(tarjetas(page).filter({ hasText: tituloEnB })).toHaveCount(1);
    await expect(etiquetaDeKpi(page, indicadorEnB)).toBeVisible();
    expect(await disenoDelTablero(page, idCopia)).toEqual(origen);

    await agregarWidget(page, vigilancia, `Tabla solo de la copia ${corrida}`);
    await expect(tarjetas(page)).toHaveCount(2);
    expect(await disenoDelTablero(page, idVacioB)).toEqual(origen);

    await abrirTablero(page, `dashboard?tablero=${idVacioB}`);
    await expect(tarjetas(page)).toHaveCount(1);
    await abrirTablero(page, `dashboard?tablero=${idCopia}`);
    await expect(tarjetas(page)).toHaveCount(2);
  });
});

test.describe('Tablero: compartir y permisos del lector', () => {
  test.skip(
    !credencialesLector(),
    'Define E2E_VIEWER_USER y E2E_VIEWER_PASSWORD para probar la cuenta de solo lectura.',
  );

  let tableroId = '';
  let lectorId = '';
  const nombre = `E2E compartido ${corrida}`;
  const ocultoPorElDueno = 'flow';

  test.beforeAll(async () => {
    const api = await iniciarApi();
    tableroId = (
      await api.exigir('POST', '/api/v1/dashboards', {
        name: nombre,
        layoutJson: JSON.stringify({ version: 2, widgets: [], kpis: [], hidden: [ocultoPorElDueno] }),
      })
    ).id;
    const miembros = (await api.exigir('GET', '/api/v1/dashboards/members')) as { id: string; email: string }[];
    lectorId = miembros.find((m) => m.email === 'e2e-lector@finanzas.test')?.id ?? '';
    expect(lectorId).not.toBe('');
  });

  test('DAS-17 el dueño comparte un tablero con el lector desde la pantalla y queda en la API', async ({
    page,
    vigilancia,
  }) => {
    await abrirTablero(page, `dashboard?tablero=${tableroId}`);
    expect((await leerTablero(page, tableroId)).sharedWith).toEqual([]);
    await page.getByRole('button', { name: 'Compartir', exact: true }).click();
    const lector = page.getByRole('checkbox', { name: /Lector E2E/ });
    await expect(lector).not.toBeChecked();
    await lector.click();
    const marca = vigilancia.marca();
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect.poll(() => vigilancia.exitosasDesde(marca, /PUT .*\/shares$/).length).toBeGreaterThan(0);
    const compartido = await leerTablero(page, tableroId);
    expect(compartido.sharedWith.map((x: { id: string }) => x.id)).toEqual([lectorId]);
    await page.reload();
    await expect(page.getByRole('combobox', { name: /^Tablero/ })).toContainText(nombre);
    await page.getByRole('combobox', { name: /^Tablero/ }).click();
    await expect(page.getByRole('option', { name: new RegExp(nombre) })).toContainText('Compartido con 1');
    await page.keyboard.press('Escape');
  });

  test('DAS-17 el lector ve el tablero en «compartidos conmigo», sin poder editarlo, y el API se lo rechaza', async ({
    browser,
  }) => {
    const contexto = await contextoDelLector(browser);
    try {
      const page = await contexto.newPage();
      await abrirTablero(page);
      await expect(page.getByRole('button', { name: 'Nuevo tablero' })).toHaveCount(0);
      await page.getByRole('combobox', { name: /^Tablero/ }).click();
      const opcion = page.getByRole('option', { name: new RegExp(nombre) });
      await expect(opcion).toContainText('Compartido por Propietario E2E');
      await opcion.click();
      await expect(page).toHaveURL(new RegExp(`tablero=${tableroId}`));
      await expect(page.getByText('Solo lectura · de Propietario E2E')).toBeVisible();
      for (const boton of [
        'Nuevo tablero',
        'Renombrar',
        'Compartir',
        'Borrar tablero',
        'Fijar en el menú',
        'Personalizar',
      ])
        await expect(page.getByRole('button', { name: boton, exact: true }), `botón «${boton}»`).toHaveCount(0);
      await expect(page.locator('fin-widget-card h2', { hasText: 'Flujo de caja' })).toHaveCount(0);
      await expect(page.locator('fin-widget-card h2', { hasText: 'Gastos por categoría' })).toHaveCount(1);

      const lectura = await page.request.get(`${apiUrl}/api/v1/dashboards/${tableroId}`);
      expect(lectura.status()).toBe(200);
      expect((await lectura.json()).isMine).toBe(false);

      const antes = await tableroDeLaApi(tableroId);
      const edicion = await escribirComo(page, 'PUT', `/api/v1/dashboards/${tableroId}`, {
        name: 'Secuestrado',
        layoutJson: null,
        isPinned: true,
      });
      expect([403, 404], `PUT: ${JSON.stringify(edicion.cuerpo)}`).toContain(edicion.estado);
      const borrado = await escribirComo(page, 'DELETE', `/api/v1/dashboards/${tableroId}`);
      expect(borrado.estado, `DELETE: ${JSON.stringify(borrado.cuerpo)}`).toBe(403);
      const reparto = await escribirComo(page, 'PUT', `/api/v1/dashboards/${tableroId}/shares`, { users: [lectorId] });
      expect(reparto.estado, `shares: ${JSON.stringify(reparto.cuerpo)}`).toBe(403);
      const creacion = await escribirComo(page, 'POST', '/api/v1/dashboards', { name: 'No debe existir' });
      expect(creacion.estado, `POST: ${JSON.stringify(creacion.cuerpo)}`).toBe(403);
      for (const rechazo of [edicion, borrado, reparto, creacion])
        expect(JSON.stringify(rechazo.cuerpo)).not.toMatch(/csrf/i);
      expect(await tableroDeLaApi(tableroId)).toEqual(antes);
      expect((await tablerosDelUsuario(page)).some((x) => x.name === 'No debe existir')).toBe(false);
    } finally {
      await contexto.close();
    }
  });

  test('DAS-17 dejar de compartir quita el tablero al lector', async ({ page, browser, vigilancia }) => {
    await abrirTablero(page, `dashboard?tablero=${tableroId}`);
    await page.getByRole('button', { name: 'Compartir', exact: true }).click();
    const lector = page.getByRole('checkbox', { name: /Lector E2E/ });
    await expect(lector).toBeChecked();
    await lector.click();
    const marca = vigilancia.marca();
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect.poll(() => vigilancia.exitosasDesde(marca, /PUT .*\/shares$/).length).toBeGreaterThan(0);
    expect((await leerTablero(page, tableroId)).sharedWith).toEqual([]);

    const contexto = await contextoDelLector(browser);
    try {
      const paginaLector = await contexto.newPage();
      await abrirTablero(paginaLector);
      await paginaLector.getByRole('combobox', { name: /^Tablero/ }).click();
      await expect(paginaLector.getByRole('option', { name: new RegExp(nombre) })).toHaveCount(0);
      await paginaLector.keyboard.press('Escape');
      const ausente = await paginaLector.request.get(`${apiUrl}/api/v1/dashboards/${tableroId}`);
      expect(ausente.status()).toBe(404);
      await abrirTablero(paginaLector, `dashboard?tablero=${tableroId}`);
      await expect(paginaLector.getByRole('combobox', { name: /^Tablero/ })).toContainText('Principal');
      await paginaLector.close();
    } finally {
      await contexto.close();
    }
    vigilancia.aceptarErroresEsperados();
  });

  async function tableroDeLaApi(id: string) {
    const api = await iniciarApi();
    const { updatedAt, ...resto } = await api.exigir('GET', `/api/v1/dashboards/${id}`);
    void updatedAt;
    return resto;
  }
});

test.describe('Tablero: piezas según el permiso del rol', () => {
  test.skip(
    !credencialesLector(),
    'Define E2E_VIEWER_USER y E2E_VIEWER_PASSWORD para probar la cuenta de solo lectura.',
  );

  const soloAvanzados = ['Movimiento neto por cuenta', 'Gasto promedio por categoría'];
  const titulosDe = (page: import('@playwright/test').Page) => page.locator('fin-widget-card h2').allTextContents();

  test('DAS-18 el dueño ve todos los widgets y el lector solo los que su rol permite', async ({ page, browser }) => {
    await abrirTablero(page);
    await expect.poll(async () => (await titulosDe(page)).length).toBeGreaterThan(5);
    const delDueno = (await titulosDe(page)).map((x) => x.trim());
    for (const titulo of soloAvanzados) expect(delDueno).toContain(titulo);
    await expect(
      page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }),
    ).toBeVisible();

    const sesion = await (await page.request.get(`${apiUrl}/api/v1/session`)).json();
    expect(sesion.permissions).toEqual(
      expect.arrayContaining(['dashboard.widget.compromisos.ver', 'dashboard.widget.salud.ver']),
    );

    const contexto = await contextoDelLector(browser);
    try {
      const paginaLector = await contexto.newPage();
      await abrirTablero(paginaLector);
      await expect.poll(async () => (await titulosDe(paginaLector)).length).toBeGreaterThan(5);
      const permisos: string[] = (await (await paginaLector.request.get(`${apiUrl}/api/v1/session`)).json())
        .permissions;
      expect(permisos).not.toContain('dashboard.widget.compromisos.ver');
      expect(permisos).not.toContain('dashboard.widget.salud.ver');
      expect(permisos).toEqual(expect.arrayContaining(['dashboard.widget.flujo.ver', 'dashboard.tabla.ver']));
      const delLector = (await titulosDe(paginaLector)).map((x) => x.trim());
      expect(delLector).toEqual(delDueno.filter((titulo) => !soloAvanzados.includes(titulo)));
      for (const titulo of soloAvanzados) expect(delLector).not.toContain(titulo);

      await expect(
        paginaLector.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }),
      ).toHaveCount(0);
      await expect(paginaLector.getByRole('button', { name: 'Agregar gráfica' })).toHaveCount(0);
      await expect(paginaLector.locator('[data-slot=solo-lectura]')).toBeVisible();
      for (const kpi of ['Balance del periodo', 'Ingresos', 'Gastos', 'Movimientos'])
        await expect(etiquetaDeKpi(paginaLector, kpi)).toBeVisible();

      const rango = rangoDe(hoy(), 'month');
      const esperado = totalesDe(await movimientosDelRango(paginaLector, rango));
      await expect.poll(() => numeroDeKpi(paginaLector, 'Gastos')).toBe(esperado.gastos);
      await expect.poll(() => numeroDeKpi(paginaLector, 'Ingresos')).toBe(esperado.ingresos);
      await paginaLector.close();
    } finally {
      await contexto.close();
    }
  });
});

test.describe('Tablero: tabla «Movimientos del periodo»', () => {
  const categoriaTabla = `E2E Tabla ${corrida}`;
  const total = 18;
  const descripcionDe = (n: number) => `E2E tabla ${String(n).padStart(2, '0')} ${corrida}`;
  const importeDe = (n: number) => n * 1000;
  const inicioDelAnio = rangoDe(hoy(), 'year').start;
  const diasAtras = Array.from({ length: 9 }, (_, dias) => dias).filter(
    (dias) => sumarDias(hoy(), -dias) >= inicioDelAnio,
  ).length;
  const fechaDe = (n: number) => sumarDias(hoy(), -(n % diasAtras));

  test.beforeAll(async () => {
    const api = await iniciarApi();
    const id = await crearCategoria(api, categoriaTabla);
    for (let n = 1; n <= total; n += 1)
      await sembrarGasto(api, `tabla-${n}`, fechaDe(n), importeDe(n), id, descripcionDe(n));
  });

  async function prepararTabla(page: import('@playwright/test').Page) {
    await abrirTablero(page);
    await elegirEscala(page, 'Año');
    await aplicarFiltro(page, 'categoria', categoriaTabla);
    await expect.poll(() => numeroDeKpi(page, 'Movimientos')).toBe(total);
    return contenedorDeTabla(page);
  }

  const rangoDeFilas = (tabla: import('@playwright/test').Locator) => tabla.locator('footer span[aria-live=polite]');
  const celdasDe = (tabla: import('@playwright/test').Locator, columna: 'fecha' | 'descripcion' | 'importe') => {
    const selector = {
      fecha: 'td:first-child',
      descripcion: 'fin-celda-descripcion [data-slot=texto-de-movimiento]',
      importe: 'fin-celda-importe',
    }[columna];
    return tabla
      .locator('tbody tr')
      .evaluateAll(
        (filas, campo) => filas.map((fila) => fila.querySelector(campo)?.textContent?.trim() ?? ''),
        selector,
      );
  };

  test('DAS-19 la tabla pagina de 15 en 15 y muestra todas las filas del periodo', async ({ page }) => {
    const tabla = await prepararTabla(page);
    await expect(rangoDeFilas(tabla)).toContainText(`1–15 de ${total}`);
    await expect(tabla.locator('tbody tr')).toHaveCount(15);
    await expect(tabla.getByRole('button', { name: 'Página anterior' })).toBeDisabled();
    await tabla.getByRole('button', { name: 'Página siguiente' }).click();
    await expect(rangoDeFilas(tabla)).toContainText(`16–${total} de ${total}`);
    await expect(tabla.locator('tbody tr')).toHaveCount(total - 15);
    await expect(tabla.getByRole('button', { name: 'Página siguiente' })).toBeDisabled();
    const vistas = [...(await celdasDe(tabla, 'descripcion'))];
    await tabla.getByRole('button', { name: 'Primera página' }).click();
    await expect(rangoDeFilas(tabla)).toContainText(`1–15 de ${total}`);
    const primeras = await celdasDe(tabla, 'descripcion');
    expect([...primeras, ...vistas].sort()).toEqual(
      Array.from({ length: total }, (_, i) => descripcionDe(i + 1)).sort(),
    );
  });

  test('DAS-19 buscar filtra las filas y una búsqueda sin resultados lo dice', async ({ page }) => {
    const tabla = await prepararTabla(page);
    const buscador = tabla
      .getByRole('searchbox')
      .or(tabla.getByPlaceholder(/Buscar/))
      .first();
    await buscador.fill(`tabla 07 ${corrida}`);
    await expect(tabla.locator('tbody tr')).toHaveCount(1);
    await expect(tabla.locator('tbody tr')).toContainText(descripcionDe(7));
    await expect(rangoDeFilas(tabla)).toContainText('1–1 de 1');
    await buscador.fill('no existe ninguna fila así');
    await expect(tabla.locator('tbody')).toContainText('Ningún resultado coincide con los filtros.');
    await buscador.fill('');
    await expect(rangoDeFilas(tabla)).toContainText(`1–15 de ${total}`);
  });

  async function ordenarPor(tabla: import('@playwright/test').Locator, columna: string) {
    const cabecera = tabla.getByRole('columnheader', { name: columna });
    const antes = await cabecera.getAttribute('aria-sort');
    await tabla.getByRole('button', { name: `Ordenar por ${columna}` }).click();
    await expect.poll(() => cabecera.getAttribute('aria-sort'), { message: `orden de ${columna}` }).not.toBe(antes);
  }

  test('DAS-19 ordenar por importe y por fecha reordena la tabla en ambos sentidos', async ({ page }) => {
    const tabla = await prepararTabla(page);
    await ordenarPor(tabla, 'Importe');
    const primero = await celdasDe(tabla, 'importe');
    await ordenarPor(tabla, 'Importe');
    const segundo = await celdasDe(tabla, 'importe');
    const valores = (lista: string[]) => lista.map(numeroDe);
    const sentido = (lista: number[]) =>
      lista.every((v, i) => i === 0 || v >= lista[i - 1])
        ? 'asc'
        : lista.every((v, i) => i === 0 || v <= lista[i - 1])
          ? 'desc'
          : 'sin orden numérico';
    const sentidos = [sentido(valores(primero)), sentido(valores(segundo))];
    expect(sentidos.slice().sort(), `importes: ${primero.join(' | ')} / ${segundo.join(' | ')}`).toEqual([
      'asc',
      'desc',
    ]);
    const extremos = [valores(primero)[0], valores(segundo)[0]].sort((a, b) => a - b);
    expect(extremos, 'el orden es de todo el periodo, no solo de la página visible').toEqual([
      -importeDe(total),
      -importeDe(1),
    ]);

    await ordenarPor(tabla, 'Fecha');
    const fechas = await celdasDe(tabla, 'fecha');
    expect(fechas).toEqual([...fechas].sort());
    expect(fechas[0]).toBe(sumarDias(hoy(), -(diasAtras - 1)));
    await ordenarPor(tabla, 'Fecha');
    const alReves = await celdasDe(tabla, 'fecha');
    expect(alReves).toEqual([...alReves].sort().reverse());
    expect(alReves[0]).toBe(hoy());
  });

  test('DAS-19 al abrir una fila el detalle muestra los datos del movimiento y enlaza a Movimientos', async ({
    page,
  }) => {
    let cayo = false;
    page.on('crash', () => {
      cayo = true;
    });
    const tabla = await prepararTabla(page);
    const n = 12;
    await tabla
      .getByRole('searchbox')
      .or(tabla.getByPlaceholder(/Buscar/))
      .first()
      .fill(descripcionDe(n));
    await expect(tabla.locator('tbody tr')).toHaveCount(1);
    await tabla.locator('tbody tr td').nth(1).click();
    const detalle = panelLateral(page);
    await expect(detalle).toContainText(descripcionDe(n));
    await expect(detalle.locator('strong').first()).toContainText(importeDe(n).toLocaleString('es-CO'));
    await expect(detalle).toContainText(fechaDe(n));
    await expect(detalle).toContainText(categoriaTabla);
    await expect(detalle).toContainText(nombres.ahorros);
    await expect(detalle).toContainText('Confirmado');

    const [delApi] = (await movimientosDelRango(page, rangoDe(hoy(), 'year'))).filter(
      (m) => m.description === descripcionDe(n),
    );
    expect(Number(delApi.amount.base.amount)).toBe(importeDe(n));
    expect(delApi.date).toBe(fechaDe(n));

    await detalle.getByRole('link', { name: 'Abrir en Movimientos' }).click();
    await expect(page).toHaveURL(/\/movements/);
    await expect(panelLateral(page)).toContainText(descripcionDe(n));
    await expect.poll(() => page.evaluate(() => document.readyState)).toBe('complete');
    expect(cayo, 'la página no debe caerse al abrir el movimiento en Movimientos').toBe(false);
  });

  test('DAS-19 «Ver todos» lleva a Movimientos', async ({ page }) => {
    await abrirTablero(page);
    await contenedorDeTabla(page)
      .getByRole('link', { name: /Ver todos/ })
      .click();
    await expect(page).toHaveURL(/\/movements/);
    await expect(page.getByRole('button', { name: /Nuevo movimiento/ }).first()).toBeVisible();
  });

  test('DAS-19 «Ver todos» conserva el periodo y los filtros del tablero', async ({ page }) => {
    await prepararTabla(page);
    await contenedorDeTabla(page)
      .getByRole('link', { name: /Ver todos/ })
      .click();
    await expect(page).toHaveURL(/\/movements/);
    await expect.poll(() => new URL(page.url()).searchParams.get('categoria')).toBe(categoriaTabla);
    await expect.poll(() => new URL(page.url()).searchParams.get('periodo')).toBe(hoy().slice(0, 4));
  });
});

test.describe('Tablero: Resumen y Explorar', () => {
  test('DAS-20 cambiar entre Resumen y Explorar conserva periodo y filtros y la URL se respeta al recargar', async ({
    page,
  }) => {
    await abrirTablero(page);
    await elegirEscala(page, 'Año');
    await aplicarFiltro(page, 'categoria', nombres.restaurantes);
    const rango = rangoDe(hoy(), 'year');
    const delAnio = (await movimientosDelRango(page, rango)).filter(
      (m) => m.linkNames.category?.name === nombres.restaurantes,
    );
    const esperado = totalesDe(delAnio);
    expect(esperado.gastos).toBeGreaterThan(0);
    await expect.poll(() => numeroDeKpi(page, 'Gastos')).toBe(esperado.gastos);

    await page.getByRole('tab', { name: 'Resumen', exact: true }).click();
    await expect(page.getByRole('tab', { name: 'Resumen', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/vista=resumen/);
    await expect(page).toHaveURL(/escala=year/);
    await expect(page).toHaveURL(/categoria=/);
    await expect(
      page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }),
    ).toHaveCount(0);
    await expect.poll(() => valorDeKpiDeResumen(page, 'Gastos')).toBe(esperado.gastos);
    await comprobarEscala(page, 'Año');
    await expect(page.getByRole('combobox', { name: /^Filtrar por categoría/ })).toContainText(nombres.restaurantes);

    await page.reload();
    await expect(page.getByRole('tab', { name: 'Resumen', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => valorDeKpiDeResumen(page, 'Gastos')).toBe(esperado.gastos);
    await comprobarEscala(page, 'Año');

    const anterior = rangoDe(desplazar(hoy(), 'year', -1), 'year');
    await page.getByRole('button', { name: 'Periodo anterior' }).click();
    const delAnterior = totalesDe(
      (await movimientosDelRango(page, anterior)).filter((m) => m.linkNames.category?.name === nombres.restaurantes),
    );
    await expect.poll(() => valorDeKpiDeResumen(page, 'Gastos')).toBe(delAnterior.gastos);

    await page.getByRole('tab', { name: 'Explorar', exact: true }).click();
    await expect(page).toHaveURL(/vista=tablero/);
    await expect(page).toHaveURL(/escala=year/);
    await expect(
      page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }),
    ).toBeVisible();
    await expect.poll(() => numeroDeKpi(page, 'Gastos')).toBe(delAnterior.gastos);
    await expect(page.getByRole('combobox', { name: /^Filtrar por categoría/ })).toContainText(nombres.restaurantes);

    await page.goto('/dashboard?vista=inventada');
    await expect(page.locator('[data-page=dashboard]')).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Resumen', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(
      page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }),
    ).toHaveCount(0);
  });

  test('DAS-21 el tablero abre en Resumen con nueve visuales en Escritorio y lo gestionado persiste tras recargar', async ({
    page,
    vigilancia,
  }) => {
    const api = await iniciarApi();
    await api.exigir('POST', '/api/v1/loans', {
      date: hoy(),
      direction: 1,
      counterparty: semilla().catalogos.persona,
      amount: { amount: '43000', currency: 'COP' },
      account: semilla().cuentas.ahorros,
      product: 0,
      description: `E2E resumen préstamo ${corrida}`,
      idempotencyKey: `e2e-das21-${corrida}`,
    });
    // El panel de tarjetas por pagar necesita deuda real; el seed básico queda a favor.
    await api.exigir('POST', '/api/v1/movements', {
      date: hoy(),
      kind: 20,
      effect: 2,
      flow: 2,
      amount: { amount: '1000000', currency: 'COP' },
      links: { card: semilla().tarjeta, category: semilla().catalogos.mercado },
      description: `E2E resumen compra tarjeta ${corrida}`,
      installments: 1,
      idempotencyKey: `e2e-das21-tarjeta-${corrida}`,
    });
    const estadoTarjeta = await api.exigir<{ debt: { amount: string } }>(
      'GET',
      `/api/v1/cards/${semilla().tarjeta}/status`,
    );
    expect(Number(estadoTarjeta.debt.amount)).toBeGreaterThan(0);
    const recurrente = `E2E resumen recurrente ${corrida}`;
    const comprobarAgenda = async () => {
      const agenda = page.locator('[data-visual=agenda]');
      await expect(agenda.locator('li').first()).toBeVisible();
      const ampliar = agenda.locator('[data-slot=ampliar-agenda]');
      if (await ampliar.isVisible()) await ampliar.click();
      await expect(agenda).toContainText(recurrente);
    };

    await ir(page, 'dashboard');
    await expect(page.getByRole('tab', { name: 'Resumen', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-visual]')).toHaveCount(9);
    expect(await page.locator('[data-visual]').evaluateAll((n) => n.map((x) => x.getAttribute('data-visual')))).toEqual(
      ['indicadores', 'flujo', 'categorias', 'tendencia', 'tarjetas', 'cuentas', 'agenda', 'presupuestos', 'deudores'],
    );
    await expect(page.locator('fin-kpi-strip')).toHaveCount(0);
    await expect(page.locator('[data-visual=deudores]')).toContainText(nombres.persona);

    await abrirPaleta(page, 'Nuevo gasto recurrente');
    const formulario = dialogo(page);
    await formulario
      .getByLabel(/Nombre|Descripción/)
      .first()
      .fill(recurrente);
    await llenarNumerosVacios(formulario, '31000');
    await elegirPendientes(formulario);
    await elegir(formulario, 'Frecuencia', 'Semanal');
    await guardarDialogo(page, vigilancia, /POST .*recurrences/);

    await ir(page, 'dashboard');
    await comprobarAgenda();

    await page.reload();
    await expect(page.locator('[data-visual]')).toHaveCount(9);
    await comprobarAgenda();
    await expect(page.locator('[data-visual=deudores]')).toContainText(nombres.persona);

    const creado = await api.exigir('POST', '/api/v1/dashboards', { name: `E2E resumen ${corrida}` });
    await abrirTablero(page, `dashboard?tablero=${creado.id}`);
    await expect(page.getByRole('tab', { name: 'Explorar', exact: true })).toHaveAttribute('aria-selected', 'true');
    await page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }).click();
    const marca = vigilancia.marca();
    const oculto = 'Mapa de árbol de gastos';
    await page
      .locator('fin-widget-card', { has: page.getByText(oculto, { exact: true }) })
      .first()
      .getByRole('button', { name: 'Ocultar' })
      .click();
    await expect.poll(() => vigilancia.exitosasDesde(marca, /PUT .*\/dashboards\//).length).toBeGreaterThan(0);
    const guardado = await disenoDelTablero(page, creado.id);

    await page.getByRole('tab', { name: 'Resumen', exact: true }).click();
    await expect(page.locator('[data-visual]')).toHaveCount(9);
    await page.reload();
    await expect(page.locator('[data-visual]')).toHaveCount(9);
    expect(await disenoDelTablero(page, creado.id)).toEqual(guardado);
    await page.getByRole('tab', { name: 'Explorar', exact: true }).click();
    await expect(page.locator('fin-widget-card').first()).toBeVisible();
    await expect(page.locator('fin-widget-card h2', { hasText: oculto })).toHaveCount(0);

    for (const ancho of [390, 820, 1440]) {
      await page.setViewportSize({ width: ancho, height: 900 });
      await ir(page, 'dashboard?vista=resumen');
      for (const visual of ['indicadores', 'flujo', 'categorias']) {
        await expect(page.locator(`[data-visual="${visual}"]`)).toBeAttached();
      }
      if (ancho === 390) {
        const tarjetas = page.locator('[data-visual=tarjetas]');
        await expect(tarjetas).toBeVisible();
        await expect(tarjetas).toContainText(nombres.tarjeta);
        await page.getByRole('button', { name: 'Más del periodo' }).click();
        await expect(page.locator('[data-slot=hoja-mas]')).toBeVisible();
      }
      const dotPorVisual: Partial<Record<string, string>> = {
        tarjetas: 'Ir a Tarjetas por pagar',
        deudores: 'Ir a Quién me debe',
        agenda: 'Ir a Hoy y próximos días',
      };
      for (const visual of ['tarjetas', 'presupuestos', 'deudores', 'agenda']) {
        // Tableta muestra una sola diapositiva lateral; usa sus controles accesibles.
        if (ancho === 820 && dotPorVisual[visual]) {
          const punto = page.locator('[data-slot=carrusel-lateral-tableta]').getByRole('button', {
            name: dotPorVisual[visual],
            exact: true,
          });
          await expect(punto).toBeVisible();
          await punto.click();
          await expect(punto).toHaveAttribute('aria-current', 'true');
        }
        const panel = page.locator(`[data-visual="${visual}"]`);
        await expect(panel).toBeVisible();
        if (visual === 'tarjetas') await expect(panel).toContainText(nombres.tarjeta);
        if (visual === 'deudores') await expect(panel).toContainText(nombres.persona);
      }
      const medida = await desbordeHorizontal(page);
      expect(medida.scroll, `desborde a ${ancho}`).toBeLessThanOrEqual(medida.vista);
    }
  });
});
