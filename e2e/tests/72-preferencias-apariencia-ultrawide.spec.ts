import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Apariencia Ultrawide apila ajustes y reserva un espacio contiguo al creador de temas', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'settings?section=appearance');
  const pantalla = page.locator('[data-slot="preferencias-ultra"]');
  const ajustes = pantalla.locator('[data-slot="apariencia-ajustes"]');
  const estudio = pantalla.locator('[data-slot="estudio-en-vivo"]');
  for (const [width, height] of [
    [2560, 768],
    [2560, 1080],
    [3440, 1440],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(ajustes.getByRole('heading', { name: 'Apariencia' })).toBeVisible();
    await expect(ajustes.locator('[data-slot="ajuste-de-idioma-y-fuente"]')).toBeVisible();
    await expect(ajustes.getByRole('button', { name: /Crear o editar mi tema/ })).toHaveCount(0);
    await expect(estudio.locator('fin-theme-studio')).toBeVisible();
    const m = await pantalla.evaluate(async (el) => {
      await document.fonts.ready;
      await new Promise<void>((listo) => requestAnimationFrame(() => requestAnimationFrame(() => listo())));
      const b = (s: string) => el.querySelector<HTMLElement>(s)!.getBoundingClientRect().toJSON() as DOMRect;
      const forma = (selector: string) => {
        const hijos = [...el.querySelectorAll(selector + ' > *')].map((n) => n.getBoundingClientRect());
        return {
          columnas: new Set(hijos.map((r) => Math.round(r.left))).size,
          filas: new Set(hijos.map((r) => Math.round(r.top))).size,
          total: hijos.length,
        };
      };
      const detalle = el.querySelector<HTMLElement>('[data-slot="columna-de-detalle"]')!;
      return {
        tema: b('[data-slot="ajuste-de-temas"]'),
        idioma: b('[data-slot="ajuste-de-idioma-y-fuente"]'),
        estudio: b('[data-slot="estudio-en-vivo"]'),
        acciones: Array.from(el.querySelectorAll('[data-slot="estudio-acciones"] button')).map(
          (boton) => boton.getBoundingClientRect().toJSON() as DOMRect,
        ),
        scrollHorizontal: detalle.scrollWidth - detalle.clientWidth,
        scrollExterior: detalle.scrollHeight - detalle.clientHeight,
        temas: forma('[data-slot="estudio-presets"]'),
        colores: forma('[data-slot="estudio-colores"]'),
        vista: b('[data-slot="estudio-vista"]'),
        grafica: b('[data-slot="grafica-vista-previa-de-tema"]'),
        vistaCabe: (() => {
          const vista = el.querySelector<HTMLElement>('[data-slot="estudio-vista"]')!;
          const panel = vista.querySelector<HTMLElement>('[role="img"]')!;
          const contenido = panel.lastElementChild!;
          return vista.scrollHeight <= vista.clientHeight + 1 && contenido.scrollHeight <= contenido.clientHeight + 1;
        })(),
        aireEditor: (() => {
          const editor = el.querySelector<HTMLElement>('[data-slot="estudio-controles"]')!;
          const caja = editor.getBoundingClientRect();
          const cajaVisible = (nodo: Element): DOMRect =>
            (getComputedStyle(nodo).display === 'contents' ? nodo.firstElementChild! : nodo).getBoundingClientRect();
          return {
            arriba: cajaVisible(editor.firstElementChild!).top - caja.top,
            abajo: caja.bottom - cajaVisible(editor.lastElementChild!).bottom,
          };
        })(),
        editorCabe: (() => {
          const editor = el.querySelector<HTMLElement>('[data-slot="estudio-controles"]')!;
          const acciones = el.querySelector<HTMLElement>('[data-slot="estudio-acciones"]')!;
          return (
            editor.scrollHeight <= editor.clientHeight + 1 &&
            editor.getBoundingClientRect().bottom <= acciones.getBoundingClientRect().top + 1
          );
        })(),
      };
    });
    expect(m.idioma.top).toBeGreaterThanOrEqual(m.tema.bottom);
    expect(m.idioma.left).toBeCloseTo(m.tema.left, 1);
    expect(m.estudio.left).toBeGreaterThan(m.tema.right);
    expect(m.estudio.top).toBeCloseTo(m.tema.top, 1);
    expect(m.estudio.width).toBeGreaterThan(m.tema.width);
    expect(m.idioma.bottom).toBeCloseTo(m.estudio.bottom, 1);
    expect(m.acciones).toHaveLength(2);
    expect(m.acciones[0].top).toBeCloseTo(m.acciones[1].top, 1);
    expect(m.acciones[0].right).toBeLessThan(m.acciones[1].left);
    expect(m.scrollHorizontal).toBeLessThan(2);
    expect(m.scrollExterior, `Contenedor a ${width}×${height}: ${JSON.stringify(m)}`).toBeLessThan(2);
    expect(m.editorCabe, `Editor a ${width}×${height}: ${JSON.stringify(m)}`).toBe(true);
    expect(m.vistaCabe, `Vista previa a ${width}×${height}: ${JSON.stringify(m)}`).toBe(true);
    expect(m.vista.bottom).toBeLessThan(m.acciones[0].top);
    if (height >= 1080) {
      expect(m.grafica.height).toBeGreaterThan(140);
      expect(m.aireEditor.arriba).toBeGreaterThan(6);
      expect(Math.abs(m.aireEditor.arriba - m.aireEditor.abajo)).toBeLessThan(3);
    }
    expect(m.temas).toEqual({ columnas: 3, filas: 2, total: 6 });
    expect(m.colores).toEqual({ columnas: 3, filas: 2, total: 6 });
  }
  await estudio.getByRole('button', { name: 'Terracota', exact: true }).click();
  await expect(
    estudio.locator('[data-slot="estudio-colores"] label').filter({ hasText: 'Principal' }).locator('input'),
  ).toHaveValue('#9a3412');
  await testInfo.attach('apariencia-ultrawide', {
    path: await estudio
      .screenshot({ path: testInfo.outputPath('apariencia-ultrawide.png') })
      .then(() => testInfo.outputPath('apariencia-ultrawide.png')),
    contentType: 'image/png',
  });
});
