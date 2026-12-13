import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ClienteApi } from '../support/api';
import { baseConDatosAjenos, sembrarDatosDeMedidas } from '../support/datos-de-medidas';
import { credencialesPropietario } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { medirPantalla, observarSaltosDeDiseno } from '../support/medidas';
import {
  claveDeBase,
  comparar,
  formatearMejoras,
  formatearRegresiones,
  ordenarBase,
  sinCulpables,
  type LineaBase,
} from '../support/medidas-base';

const rutas = [
  'dashboard',
  'dashboard?vista=resumen',
  'movements',
  'calendar',
  'accounts',
  'people',
  'portfolio',
  'planning',
  'reports',
  'notifications',
  'settings',
  'admin?tab=summary',
  'admin?tab=users',
  'admin?tab=roles',
  'admin?tab=organizations',
  'admin?tab=flags',
  'admin?tab=audit',
  'admin?tab=errors',
];

const escenarios = [
  { nombre: 'móvil', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { nombre: 'tableta', viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  {
    nombre: 'tableta apaisada',
    viewport: { width: 1180, height: 820 },
    isMobile: false,
    hasTouch: true,
    deviceScaleFactor: 2,
  },
  {
    nombre: 'escritorio',
    viewport: { width: 1440, height: 900 },
    isMobile: false,
    hasTouch: false,
    deviceScaleFactor: 1,
  },
];

const archivoBase = join(__dirname, '..', 'medidas-base.json');
const actualizarBase = process.env.E2E_ACTUALIZAR_MEDIDAS === '1';

const leerBase = (): LineaBase => (existsSync(archivoBase) ? JSON.parse(readFileSync(archivoBase, 'utf8')) : {});

let motivoParaOmitir: string | null = null;

test.describe('Medidas por tamaño', () => {
  test.beforeAll(async () => {
    const credenciales = credencialesPropietario();
    const api = new ClienteApi();
    await api.iniciarSesion(credenciales.usuario, credenciales.clave);
    motivoParaOmitir = await baseConDatosAjenos(api);
    if (motivoParaOmitir) return;
    await sembrarDatosDeMedidas(api);
  });

  for (const escenario of escenarios) {
    test.describe(`${escenario.nombre} ${escenario.viewport.width}px`, () => {
      test.use({
        viewport: escenario.viewport,
        isMobile: escenario.isMobile,
        hasTouch: escenario.hasTouch,
        deviceScaleFactor: escenario.deviceScaleFactor,
      });

      for (const ruta of rutas) {
        test(`/${ruta}`, async ({ page }, info) => {
          test.skip(
            motivoParaOmitir !== null,
            `Las medidas exigen una base recién creada (${motivoParaOmitir}); corre este spec primero.`,
          );
          await observarSaltosDeDiseno(page);
          await page.goto(`/${ruta}`, { waitUntil: 'domcontentloaded' });
          await expect(page.locator('[data-page], fin-sin-seccion').first()).toBeVisible();
          await expect(page.locator('hlm-spinner, .animate-spin')).toHaveCount(0);
          await expect(page.locator('main')).not.toHaveText(/^\s*$/);
          await page.waitForLoadState('networkidle');

          const punteroGrueso = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
          expect(punteroGrueso, 'puntero grueso emulado').toBe(escenario.hasTouch);

          const medidas = await medirPantalla(page, escenario.hasTouch);
          const clave = claveDeBase(ruta, escenario.viewport.width);
          const base = leerBase()[clave];
          if (actualizarBase || !base) {
            writeFileSync(
              archivoBase,
              `${JSON.stringify(ordenarBase({ ...leerBase(), [clave]: sinCulpables(medidas) }), null, 2)}\n`,
            );
            info.annotations.push({ type: 'medidas-base-generada', description: clave });
            return;
          }
          const veredicto = comparar(base, sinCulpables(medidas));
          if (veredicto.mejoras.length)
            info.annotations.push({
              type: 'medidas-mejoran-baja-la-base',
              description: formatearMejoras(ruta, escenario.viewport.width, veredicto),
            });
          expect(
            veredicto.regresiones,
            formatearRegresiones(ruta, escenario.viewport.width, veredicto, medidas.culpables),
          ).toEqual([]);
        });
      }
    });
  }
});
