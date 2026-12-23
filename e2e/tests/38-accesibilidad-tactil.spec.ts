import {
  analizarAxe,
  bordesDeControlDebiles,
  desbordeHorizontal,
  objetivosTactilesMenores,
  textosCortados,
  textosMenores,
} from '../support/auditoria';
import { expect, test } from '../support/fixtures';
import { pantallas } from '../support/pantallas-tactiles';
import { ir } from '../support/ui';

const tamanos = [
  { nombre: 'móvil', viewport: { width: 390, height: 844 } },
  { nombre: 'tableta', viewport: { width: 820, height: 1180 } },
];

for (const tamano of tamanos) {
  test.describe(`Accesibilidad táctil · ${tamano.nombre} ${tamano.viewport.width}px`, () => {
    test.use({ viewport: tamano.viewport, hasTouch: true, isMobile: true });

    for (const pantalla of pantallas) {
      test(`ACC-01 ${pantalla.nombre}: objetivos de 44 px, texto de 12 px y bordes 3:1`, async ({ page }) => {
        await pantalla.abrir(page);
        const desborde = await desbordeHorizontal(page);
        expect.soft(desborde.scroll, 'desborde horizontal').toBeLessThanOrEqual(desborde.vista + 1);
        expect.soft(await textosMenores(page), 'texto menor de 12 px').toEqual([]);
        expect.soft(await bordesDeControlDebiles(page), 'bordes de control bajo 3:1').toEqual([]);
        expect.soft(await objetivosTactilesMenores(page), 'objetivos táctiles menores de 44 px').toEqual([]);
      });
    }
  });
}

for (const ancho of [360, 390]) {
  test.describe(`Barra inferior · ${ancho}px`, () => {
    test.use({ viewport: { width: ancho, height: 844 }, hasTouch: true, isMobile: true });

    test('ACC-03 los nombres de la barra inferior se leen completos', async ({ page }) => {
      await ir(page, 'movements');
      await expect(page.locator('[data-slot=barra-inferior]')).toBeVisible();
      expect(await textosCortados(page, '[data-slot=barra-inferior]')).toEqual([]);
    });
  });
}

test.describe('Tablero en modo personalizar · tableta', () => {
  test.use({ viewport: tamanos[1].viewport, hasTouch: true, isMobile: true });

  test('ACC-04 el asa de arrastre no queda recortada por la tarjeta', async ({ page }) => {
    await ir(page, 'dashboard?vista=tablero');
    const explorar = page.locator('fin-inicio-tableta-explorar');
    await explorar.locator('fin-selector-de-tableros').getByRole('button', { name: 'Personalizar', exact: true }).tap();
    await expect(explorar.locator('[data-tour=dashboard-panel]')).toBeVisible();
    const asa = explorar.locator('[data-slot=tablero-grid] [cdkdraghandle]').first();
    await asa.evaluate((nodo) => nodo.scrollIntoView({ block: 'center' }));
    await expect
      .poll(() =>
        asa.evaluate((nodo) => {
          const caja = nodo.getBoundingClientRect();
          return nodo.contains(document.elementFromPoint(caja.left + caja.width / 2, caja.top + 4));
        }),
      )
      .toBe(true);
  });
});

const temas = ['light', 'dark', 'ocean', 'sand', 'berry'] as const;
const pantallasDeContraste = [
  'dashboard',
  'movements',
  'calendar',
  'settings?section=categories',
  'settings?section=studio',
];

test.describe('Contraste por tema', () => {
  for (const ruta of pantallasDeContraste) {
    for (const tema of temas) {
      test(`ACC-02 ${ruta} en el tema ${tema}`, async ({ page }) => {
        await ir(page, ruta);
        await expect(page.locator('hlm-spinner, .animate-spin')).toHaveCount(0);
        await page.waitForLoadState('networkidle');
        await page.evaluate((elegido) => (document.documentElement.dataset['theme'] = elegido), tema);
        await page.waitForTimeout(400);
        const principal = page.locator('main [data-slot=button].bg-primary:visible').first();
        if (await principal.count()) await principal.hover();
        await page.waitForTimeout(250);
        const contraste = (await analizarAxe(page)).filter((hallazgo) => hallazgo.id === 'color-contrast');
        expect.soft(contraste, 'contraste de texto').toEqual([]);
        expect.soft(await bordesDeControlDebiles(page), 'bordes de control bajo 3:1').toEqual([]);
      });
    }
  }
});
