import { expect, test } from '@playwright/test';
import { medirPantalla } from '../support/medidas';
import { comparar, formatearRegresiones, type Culpables, type MedidasDePantalla } from '../support/medidas-base';

const base: MedidasDePantalla = {
  desbordePagina: false,
  tablasDesbordadas: 1,
  objetivosChicos: 10,
  textoChico: 3,
  cls: 0.05,
};

const sinCulpables: Culpables = { desbordePagina: [], tablasDesbordadas: [], objetivosChicos: [], textoChico: [] };

test.describe('Medidas: comparación contra la base', () => {
  test('MED-01 igual a la base no regresa ni mejora', () => {
    expect(comparar(base, { ...base })).toEqual({ regresiones: [], mejoras: [] });
  });

  test('MED-02 más objetivos, más tablas, más texto, desborde nuevo y CLS alto regresan', () => {
    const actual: MedidasDePantalla = {
      desbordePagina: true,
      tablasDesbordadas: 2,
      objetivosChicos: 11,
      textoChico: 4,
      cls: 0.08,
    };
    const medidas = comparar(base, actual).regresiones.map((r) => r.medida);
    expect(medidas).toEqual(['desbordePagina', 'tablasDesbordadas', 'objetivosChicos', 'textoChico', 'cls']);
  });

  test('MED-03 el CLS dentro de la tolerancia de 0,02 no regresa', () => {
    expect(comparar(base, { ...base, cls: 0.07 }).regresiones).toEqual([]);
    expect(comparar(base, { ...base, cls: 0.071 }).regresiones.map((r) => r.medida)).toEqual(['cls']);
  });

  test('MED-04 menos objetivos y sin desborde cuentan como mejora', () => {
    const veredicto = comparar(
      { ...base, desbordePagina: true },
      { ...base, desbordePagina: false, objetivosChicos: 4, cls: 0 },
    );
    expect(veredicto.regresiones).toEqual([]);
    expect(veredicto.mejoras.map((m) => m.medida)).toEqual(['desbordePagina', 'objetivosChicos', 'cls']);
  });

  test('MED-05 objetivos no medidos se ignoran', () => {
    const sinPuntero = { ...base, objetivosChicos: null };
    expect(comparar(sinPuntero, { ...sinPuntero })).toEqual({ regresiones: [], mejoras: [] });
  });

  test('MED-06 el fallo dice pantalla, tamaño, medida, base, actual y hasta 5 culpables', () => {
    const veredicto = comparar(base, { ...base, objetivosChicos: 20 });
    const culpables: Culpables = {
      ...sinCulpables,
      objetivosChicos: ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((letra) => `button.${letra}`),
    };
    const texto = formatearRegresiones('movements', 390, veredicto, culpables);
    expect(texto).toContain('movements a 390px empeora objetivosChicos: base 10, actual 20');
    expect(texto).toContain('button.e');
    expect(texto).not.toContain('button.f');
  });
});

test.describe('Medidas: medición sobre HTML de ejemplo', () => {
  const html = `
    <style>body{margin:0;font-size:16px}</style>
    <main>
      <button id="chico" style="width:30px;height:30px;padding:0">x</button>
      <button id="grande" style="width:60px;height:60px">Grande</button>
      <div id="caja" style="width:200px;overflow:auto">
        <table id="ancha" style="width:500px"><tr><td>uno</td><td>dos</td></tr></table>
      </div>
      <span id="micro" style="font-size:10px">texto micro</span>
    </main>`;

  test('MED-07 detecta botón de 30px, tabla desbordada y texto de 10px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setContent(html);
    const medidas = await medirPantalla(page, true);
    expect(medidas.objetivosChicos).toBe(1);
    expect(medidas.tablasDesbordadas).toBe(1);
    expect(medidas.textoChico).toBe(1);
    expect(medidas.desbordePagina).toBe(false);
    expect(medidas.culpables.objetivosChicos[0]).toContain('chico');
    expect(medidas.culpables.tablasDesbordadas[0]).toContain('ancha');
    expect(medidas.culpables.textoChico[0]).toContain('micro');
  });

  const paginaConFilas = (filas: number, extra = '') => `
    <style>body{margin:0}</style>
    <main>
      <ul>${Array.from(
        { length: filas },
        (_, i) =>
          `<li><button data-slot="boton" style="width:30px;height:30px;padding:0" aria-label="Ver ${i}">v</button><span style="font-size:10px">fila ${i}</span></li>`,
      ).join('')}</ul>
      ${extra}
    </main>`;

  test('MED-10 3 filas y 30 filas dan la misma medida', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setContent(paginaConFilas(3));
    const pocas = await medirPantalla(page, true);
    await page.setContent(paginaConFilas(30));
    const muchas = await medirPantalla(page, true);
    expect(pocas.objetivosChicos).toBe(1);
    expect(pocas.textoChico).toBe(1);
    expect(muchas.objetivosChicos).toBe(pocas.objetivosChicos);
    expect(muchas.textoChico).toBe(pocas.textoChico);
    expect(muchas.culpables.objetivosChicos).toHaveLength(1);
  });

  test('MED-11 un botón pequeño de otro tipo sube la medida', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setContent(paginaConFilas(30));
    const antes = await medirPantalla(page, true);
    await page.setContent(
      paginaConFilas(30, '<a href="#x" data-slot="enlace" style="display:block;width:20px;height:20px">e</a>'),
    );
    const despues = await medirPantalla(page, true);
    expect(despues.objetivosChicos).toBe((antes.objetivosChicos ?? 0) + 1);
  });

  test('MED-12 botones del mismo tipo con etiquetas de distinto ancho dan una firma', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setContent(`
      <main>
        <button data-slot="boton" style="width:60px;height:30px">Pagar</button>
        <button data-slot="boton" style="width:96px;height:30px">Abonar mucho</button>
        <button data-slot="boton" style="width:130px;height:30px">Registrar pago</button>
      </main>`);
    expect((await medirPantalla(page, true)).objetivosChicos).toBe(1);
  });

  test('MED-08 sin puntero táctil no mide objetivos', async ({ page }) => {
    await page.setContent(html);
    const medidas = await medirPantalla(page, false);
    expect(medidas.objetivosChicos).toBeNull();
  });

  test('MED-09 detecta desborde horizontal de la página', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setContent('<div style="width:900px;height:20px">ancho</div>');
    expect((await medirPantalla(page, true)).desbordePagina).toBe(true);
  });
});
