import { identificadorDeCorrida } from '../support/entorno';
import { expect, test, type Locator, type Page, type Vigilancia } from '../support/fixtures';
import {
  abrirTablero,
  disenoDelTablero,
  hoy,
  iniciarApi,
  movimientosDelRango,
  numeroDe,
  rangoDe,
  totalesDe,
} from '../support/tablero';
import { dialogo, elegir } from '../support/ui';

const nombreDelTablero = `E2E gráficas ${identificadorDeCorrida}`;

async function borrarElTablero() {
  const api = await iniciarApi();
  const tableros = (await api.exigir('GET', '/api/v1/dashboards')) as { id: string; name: string }[];
  for (const tablero of tableros.filter((x) => x.name === nombreDelTablero))
    await api.llamar('DELETE', `/api/v1/dashboards/${tablero.id}`);
}

test.describe.configure({ mode: 'serial' });

test.describe('Tablero: gráficas ECharts propias', () => {
  let tableroId = '';

  test.beforeAll(async () => {
    await borrarElTablero();
    const api = await iniciarApi();
    tableroId = (await api.exigir('POST', '/api/v1/dashboards', { name: nombreDelTablero })).id;
  });

  test.afterAll(borrarElTablero);

  const tarjetaDeWidget = (page: Page, titulo: string) =>
    page.locator('fin-widget-card', { has: page.getByText(titulo, { exact: true }) }).first();

  async function crearGrafica(
    page: Page,
    vigilancia: Vigilancia,
    titulo: string,
    tipo: string,
    ajustar: (formulario: Locator) => Promise<void> = async () => undefined,
  ) {
    await abrirTablero(page, `dashboard?tablero=${tableroId}`);
    await page.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }).click();
    await page.getByRole('button', { name: 'Agregar gráfica' }).click();
    const formulario = dialogo(page);
    await formulario.getByRole('textbox', { name: 'Nombre' }).fill(titulo);
    await formulario.getByRole('radio', { name: tipo, exact: true }).click();
    await ajustar(formulario);
    await expect(formulario.locator('fin-chart canvas').first()).toBeVisible();
    const marca = vigilancia.marca();
    await formulario.getByRole('button', { name: 'Agregar widget' }).click();
    await expect(formulario).toBeHidden();
    await expect
      .poll(() => vigilancia.exitosasDesde(marca, /PUT .*\/dashboards\//).length, { message: 'guardado del tablero' })
      .toBeGreaterThan(0);
  }

  async function configGuardada(page: Page, titulo: string) {
    const diseno = await disenoDelTablero(page, tableroId);
    return diseno.configs.find((c: { title?: string }) => c.title === titulo);
  }

  const pixelesPintados = (tarjeta: Locator) =>
    tarjeta.locator('fin-chart canvas').evaluateAll((lienzos) =>
      lienzos.reduce((total, lienzo) => {
        const { width, height } = lienzo as HTMLCanvasElement;
        if (!width || !height) return total;
        const datos = (lienzo as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, width, height).data;
        let pintados = 0;
        for (let i = 3; i < datos.length; i += 4) if (datos[i] > 0) pintados += 1;
        return total + pintados;
      }, 0),
    );

  async function comprobarQuePinta(page: Page, titulo: string) {
    const tarjeta = tarjetaDeWidget(page, titulo);
    await tarjeta.scrollIntoViewIfNeeded();
    await expect.poll(() => pixelesPintados(tarjeta), { message: `«${titulo}» pinta` }).toBeGreaterThan(500);
    return tarjeta;
  }

  async function comprobarTabla(page: Page, titulo: string) {
    const tarjeta = await comprobarQuePinta(page, titulo);
    await tarjeta.getByRole('button', { name: 'Ver como tabla' }).click();
    const filas = tarjeta.locator('fin-chart-tabla tbody tr');
    await expect(filas.first()).toBeVisible();
    const celdas = await filas.evaluateAll((todas) =>
      todas.map((fila) => [...fila.querySelectorAll('td')].map((celda) => celda.textContent!.trim())),
    );
    await tarjeta.getByRole('button', { name: 'Ver como gráfica' }).click();
    return celdas;
  }

  async function comprobarGastoPorCategoria(page: Page, titulo: string) {
    const celdas = await comprobarTabla(page, titulo);
    const delMes = await movimientosDelRango(page, rangoDe(hoy(), 'month'));
    const [categoria, valor] = celdas.find(([nombre]) => delMes.some((m) => m.linkNames.category?.name === nombre))!;
    expect(numeroDe(valor), `gasto de ${categoria}`).toBe(
      totalesDe(delMes.filter((m) => m.linkNames.category?.name === categoria)).gastos,
    );
  }

  test('DAS-21 una gráfica propia con su configuración se añade, sobrevive a recargar y queda en la API', async ({
    page,
    vigilancia,
  }) => {
    const titulo = `Flujo propio ${identificadorDeCorrida}`;
    await crearGrafica(page, vigilancia, titulo, 'Sankey (flujos)', (formulario) =>
      elegir(formulario, 'Estilo', 'Vertical'),
    );

    expect(await configGuardada(page, titulo)).toMatchObject({
      custom: true,
      type: 'sankey',
      variant: 'vertical',
      dimension: 'account',
      dimension2: 'category',
      measure: 'expense',
    });

    await page.reload();
    await expect(page.locator('fin-kpi').first()).toBeVisible();
    expect((await comprobarTabla(page, titulo)).length).toBeGreaterThan(0);
  });

  const nuevos = [
    { type: 'custom', tipo: 'Piruletas (personalizada)' },
    { type: 'map', tipo: 'Mapa de zonas' },
    { type: 'lines', tipo: 'Líneas de flujo' },
  ] as const;

  test('DAS-22 custom, mapa y líneas de flujo se añaden, pintan, sobreviven a recargar y quedan en la API', async ({
    page,
    vigilancia,
  }) => {
    const tituloDe = (tipo: string) => `${tipo} ${identificadorDeCorrida}`;
    for (const { type, tipo } of nuevos) {
      await crearGrafica(page, vigilancia, tituloDe(tipo), tipo);
      expect(await configGuardada(page, tituloDe(tipo))).toMatchObject({ custom: true, type });
    }

    await page.reload();
    await expect(page.locator('fin-kpi').first()).toBeVisible();
    await comprobarGastoPorCategoria(page, tituloDe(nuevos[0].tipo));
    await comprobarGastoPorCategoria(page, tituloDe(nuevos[1].tipo));
    expect((await comprobarTabla(page, tituloDe(nuevos[2].tipo))).length).toBeGreaterThan(0);
    for (const { tipo } of nuevos) await comprobarQuePinta(page, tituloDe(tipo));
    expect(vigilancia.avisosDeConsola.filter((aviso) => /echarts|fin-chart/i.test(aviso))).toEqual([]);
  });
});
