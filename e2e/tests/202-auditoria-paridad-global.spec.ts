import { writeFileSync } from 'node:fs';
import {
  analizarAxe,
  contenedoresDeGraficaConScroll,
  desbordeHorizontal,
  objetivosTactilesChicos,
  objetivosTactilesMenores,
} from '../support/auditoria';
import { apiUrl, webUrl } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { iniciarApiComo } from '../support/roles';

const rutas = [
  'dashboard',
  'dashboard?vista=tablero',
  'movements',
  'calendar',
  'accounts',
  'people',
  'portfolio',
  'planning',
  'reports',
  'notifications',
  'settings',
  'settings?section=categories',
  'import',
  'admin?tab=summary',
  'admin?tab=users',
  'admin?tab=roles',
  'admin?tab=organizations',
  'admin?tab=flags',
  'admin?tab=audit',
  'admin?tab=errors',
];
const escenarios = [
  { nombre: 'movil-320', width: 320, height: 720, tactil: true },
  { nombre: 'movil-390', width: 390, height: 844, tactil: true },
  { nombre: 'movil-430', width: 430, height: 932, tactil: true },
  { nombre: 'tableta-vertical', width: 768, height: 1024, tactil: true },
  { nombre: 'tableta-horizontal', width: 1024, height: 768, tactil: true },
  { nombre: 'escritorio', width: 1440, height: 900, tactil: false },
  { nombre: 'ultrawide', width: 2560, height: 1080, tactil: false },
];
const bosque = {
  name: 'Bosque auditoria',
  primary: '#136b47',
  accent: '#136b47',
  secondary: '#ecf5ee',
  text: '#14261a',
  surface: '#ffffff',
  background: '#f4f8f5',
  border: '#d6e5da',
  radius: 12,
  custom: true,
};

for (const escenario of escenarios) {
  test.describe(escenario.nombre, () => {
    test.use({
      viewport: { width: escenario.width, height: escenario.height },
      isMobile: escenario.tactil,
      hasTouch: escenario.tactil,
      deviceScaleFactor: escenario.tactil ? 2 : 1,
    });
    for (const tema of ['light', 'dark', 'custom'] as const) {
      test(`Matriz de 20 rutas ${tema}`, async ({ page }, info) => {
        test.setTimeout(360_000);
        test.skip(
          !/^finanzas_e2e_auditoria_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
            ![apiUrl, webUrl].every((u) => ['localhost', '127.0.0.1'].includes(new URL(u).hostname)),
          'Solo base sintética aislada',
        );
        const api = await iniciarApiComo('superadmin');
        const sesion = await api.exigir('GET', '/api/v1/session');
        const anterior = await api.exigir('GET', '/api/v1/preferences');
        const resultados: object[] = [];
        await api.exigir('PUT', '/api/v1/superadmin/feature-flags/import', {
          organizationId: sesion.organization.id,
          userId: null,
          isEnabled: true,
        });
        await api.exigir('PUT', '/api/v1/preferences', {
          ...anterior,
          theme: tema === 'dark' ? 'dark' : 'light',
          // null conserva la paleta existente (contrato API); {} desactiva explícitamente la personalización.
          customThemeJson: tema === 'custom' ? JSON.stringify(bosque) : '{}',
        });
        const persistido = await api.exigir('GET', '/api/v1/preferences');
        expect(persistido.theme).toBe(tema === 'dark' ? 'dark' : 'light');
        expect(JSON.parse(persistido.customThemeJson ?? '{}').custom === true).toBe(tema === 'custom');
        await page.context().clearCookies();
        await page.context().addCookies(api.estadoDeAlmacenamiento().cookies);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        try {
          for (const ruta of rutas) {
            await test.step(ruta, async () => {
              await page.goto(`/${ruta}`, { waitUntil: 'domcontentloaded' });
              await expect(page.locator('[data-page]:visible').first()).toBeVisible();
              await expect(page.locator('main').first()).not.toHaveText(/^\s*$/);
              await expect(page.locator('hlm-spinner:visible, .animate-spin:visible')).toHaveCount(0);
              await expect
                .poll(() =>
                  page.evaluate(() => {
                    const root = document.documentElement;
                    return {
                      theme: root.dataset.theme,
                      accent: getComputedStyle(root).getPropertyValue('--accent').trim().toLowerCase(),
                      customAccent: root.style.getPropertyValue('--accent').trim().toLowerCase(),
                    };
                  }),
                )
                .toEqual({
                  theme: tema === 'dark' ? 'dark' : 'light',
                  accent: tema === 'custom' ? bosque.accent : tema === 'dark' ? '#a78bfa' : '#6234e0',
                  customAccent: tema === 'custom' ? bosque.accent : '',
                });
              await page.evaluate(async () => {
                await document.fonts.ready;
                await new Promise<void>((resolve) =>
                  requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
                );
              });
              const desborde = await desbordeHorizontal(page);
              const graficas = await contenedoresDeGraficaConScroll(page);
              const graves = (await analizarAxe(page, true)).filter(
                (h) => h.impacto === 'serious' || h.impacto === 'critical',
              );
              const objetivos24 = await objetivosTactilesChicos(page);
              const encargadaHoja = escenario.width < 600 && ruta === 'settings?section=categories';
              const encabezadosConHoja = await page.getByRole('heading', { level: 1 }).count();
              const objetivos44 = escenario.tactil && tema === 'light' ? await objetivosTactilesMenores(page) : [];
              let tituloDialogo: string | null = null;
              if (encargadaHoja) {
                const dialogo = page.getByRole('dialog', { name: /Categorías y límites/i });
                await expect(dialogo).toHaveCount(1);
                await expect(dialogo).toHaveAttribute('aria-modal', 'true');
                const heading = dialogo.getByRole('heading', { level: 2, name: /Categorías y límites/i });
                await expect(heading).toBeVisible();
                tituloDialogo = await heading.textContent();
                await page.screenshot({
                  path: info.outputPath('settings-categories-modal.png'),
                  animations: 'disabled',
                });
                await page.keyboard.press('Escape');
                await expect(dialogo).toHaveCount(0);
                await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
              }
              const encabezados = await page.getByRole('heading', { level: 1 }).count();
              const registro = {
                ruta,
                desborde,
                graficas,
                graves,
                objetivos24,
                objetivos44,
                encabezados,
                encabezadosConHoja,
                tituloDialogo,
              };
              resultados.push(registro);
              expect.soft(desborde.scroll, ruta + ' desborde').toBeLessThanOrEqual(desborde.vista + 1);
              expect.soft(graficas, ruta + ' graficas').toEqual([]);
              expect.soft(graves, ruta + ' axe').toEqual([]);
              expect.soft(objetivos24, ruta + ' objetivos 24').toEqual([]);
              expect.soft(encabezados, ruta + ' encabezado H1').toBe(1);
              if (objetivos44.length)
                info.annotations.push({ type: 'objetivos-44', description: `${ruta}: ${objetivos44.join('; ')}` });
              if (
                ['movil-390', 'tableta-vertical', 'tableta-horizontal'].includes(escenario.nombre) ||
                graves.length ||
                desborde.scroll > desborde.vista + 1
              )
                await page.screenshot({
                  path: info.outputPath(`${ruta.replace(/[^a-z0-9]+/gi, '-')}.png`),
                  animations: 'disabled',
                });
            });
          }
        } finally {
          writeFileSync(info.outputPath('mediciones.json'), JSON.stringify({ escenario, tema, resultados }, null, 2));
          await api.exigir('PUT', '/api/v1/preferences', {
            ...anterior,
            customThemeJson: anterior.customThemeJson ?? '{}',
          });
        }
      });
    }
  });
}
