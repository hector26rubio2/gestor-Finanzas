import { expect, test, type Locator, type Page } from '../support/fixtures';
import { prepararContexto } from '../support/contexto';
import { identificadorDeCorrida, webUrl } from '../support/entorno';
import { abrirPaleta, dialogo, ir } from '../support/ui';

const CUENTAS_PARA_VER_EL_BUSCADOR = 12;
const EDITABLES =
  'input:not([type]), input:is([type=text],[type=search],[type=number],[type=email],[type=password],[type=tel],[type=url]), textarea';

async function revisarCampos(page: Page, raiz: Locator, etiqueta: string, comprobarFoco: boolean) {
  await expect(raiz).toBeVisible();
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished),
    ),
  );
  const campos = await raiz.locator(EDITABLES).all();
  const revisados: string[] = [];
  for (const campo of campos) {
    if (!(await campo.isVisible()) || !(await campo.isEditable())) continue;
    const incluido = await campo.evaluate((el) => {
      if (el.closest('[inert],[aria-hidden=true]')) return false;
      const r = el.getBoundingClientRect(),
        css = getComputedStyle(el);
      return r.width >= 14 && r.height >= 14 && css.opacity !== '0';
    });
    if (!incluido) continue;
    await campo.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }));
    const medidas = await campo.evaluate((el) => {
      const c = el.getBoundingClientRect();
      const marco = el.closest('[data-slot=contorno-editable], [data-slot=input-group]');
      const m = marco?.getBoundingClientRect();
      const r = m && m.width > 0 && m.height > 0 ? m : c;
      const nombre =
        el.getAttribute('aria-label') || el.getAttribute('name') || el.getAttribute('placeholder') || el.tagName;
      return {
        nombre,
        top: { x: c.left + c.width * 0.4, y: r.top + 1.5 },
        left: { x: r.left + 1.5, y: c.top + c.height * 0.5 },
        centro: { x: c.left + c.width * 0.45, y: c.top + c.height * 0.5 },
      };
    });
    const hit = async (p: { x: number; y: number }) => {
      await page.mouse.move(p.x, p.y);
      return campo.evaluate((el, p) => {
        const nodo = document.elementFromPoint(p.x, p.y);
        const marco = el.closest('[data-slot=contorno-editable], [data-slot=input-group]') ?? el;
        return {
          cursor: nodo ? getComputedStyle(nodo).cursor : '',
          enMarco: !!nodo && marco.contains(nodo),
          esCampo: nodo === el,
          nodo: nodo?.tagName ?? '',
        };
      }, p);
    };
    const centro = await hit(medidas.centro);
    expect(centro, etiqueta + ' / ' + medidas.nombre + ' (centro)').toMatchObject({ enMarco: true, esCampo: true });
    expect(['text', 'auto'], etiqueta + ' / ' + medidas.nombre + ' (cursor interior)').toContain(centro.cursor);
    for (const [lado, punto] of [
      ['superior', medidas.top],
      ['izquierdo', medidas.left],
    ] as const) {
      const borde = await hit(punto);
      expect(
        borde.enMarco,
        etiqueta + ' / ' + medidas.nombre + ' (borde ' + lado + ' fuera de marco: ' + borde.nodo + ')',
      ).toBe(true);
      expect(
        borde.cursor === 'default' || (borde.cursor === 'auto' && !borde.esCampo),
        etiqueta + ' / ' + medidas.nombre + ' (cursor ' + lado + ': ' + borde.cursor + ', ' + borde.nodo + ')',
      ).toBe(true);
    }
    if (comprobarFoco) {
      await campo.click();
      await expect(campo, etiqueta + ' / ' + medidas.nombre + ' conserva foco').toBeFocused();
    }
    revisados.push(medidas.nombre);
  }
  console.log(etiqueta + ': ' + revisados.length + ' campos [' + revisados.join('; ') + ']');
  return revisados.length;
}
for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Otros campos en Tableta ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: false });
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
    });
    test('formularios de Nueva cuenta, Nueva persona y Nueva inversión', async ({ page }) => {
      test.setTimeout(90000);
      await ir(page, 'accounts');
      await abrirPaleta(page, 'Nueva cuenta');
      await expect(dialogo(page).locator('input[name="cuenta.name"]')).toBeVisible();
      expect(await revisarCampos(page, dialogo(page), 'Nueva cuenta ' + width, true)).toBeGreaterThanOrEqual(2);

      await ir(page, 'people');
      await abrirPaleta(page, 'Nueva persona');
      await expect(dialogo(page).locator(EDITABLES).first()).toBeVisible();
      expect(await revisarCampos(page, dialogo(page), 'Nueva persona ' + width, true)).toBeGreaterThanOrEqual(1);

      await ir(page, 'portfolio');
      await abrirPaleta(page, 'Nueva inversión');
      await expect(dialogo(page).locator(EDITABLES).first()).toBeVisible();
      expect(await revisarCampos(page, dialogo(page), 'Nueva inversión ' + width, true)).toBeGreaterThanOrEqual(2);
    });

    test('buscador de Cuentas, Escenarios de Planificación y editor de Reportes', async ({ page, apiComo }) => {
      test.setTimeout(90000);
      const api = await apiComo('superadmin');
      const { length: cuentas } = await api.exigir('GET', '/api/v1/accounts');
      for (let numero = cuentas; numero < CUENTAS_PARA_VER_EL_BUSCADOR; numero++)
        await api.exigir('POST', '/api/v1/accounts', {
          name: `Cuenta ${numero} para el buscador ${identificadorDeCorrida}`,
          kind: 3,
          currency: 'COP',
        });
      await ir(page, 'accounts');
      await expect(
        page
          .getByRole('textbox', { name: 'Buscar cuenta' })
          .or(page.getByRole('searchbox', { name: 'Buscar cuenta' }))
          .or(page.getByRole('combobox', { name: 'Buscar cuenta' }))
          .or(page.locator('input[aria-label="Buscar cuenta"]'))
          .first(),
      ).toBeVisible();
      expect(await revisarCampos(page, page.locator('main'), 'Buscar cuenta ' + width, false)).toBeGreaterThanOrEqual(
        1,
      );
      await ir(page, 'planning');
      await page.getByRole('tab', { name: 'Deudas', exact: true }).click();
      // El nombre del escenario se ofrece solo cuando existe una proyección de deuda efectiva.
      // Agregamos una deuda hipotética reproducible, sin escribir movimientos ni guardar el plan.
      const deudas = page.locator('button[data-tour=planificacion-abrir-deudas]');
      await expect(deudas).toBeVisible();
      if ((await deudas.getAttribute('aria-expanded')) !== 'true') await deudas.click();
      await page.locator('[data-tour=planificacion-agregar-deuda]').click();
      const hipotetica = page.locator('[data-slot=formulario-deuda-simulada]');
      await hipotetica.locator('input[name=nombre]').fill('Deuda simulada cursor Tablet');
      await hipotetica.locator('input[name=saldo]').fill('1200000');
      await hipotetica.locator('input[name=tasa]').fill('1');
      await hipotetica.locator('input[name=cuotas]').fill('12');
      await hipotetica.locator('button[type=submit]').click();
      await expect(page.locator('[data-slot=deuda-simulada] input').first()).toHaveValue(
        'Deuda simulada cursor Tablet',
      );
      const escenarios = page.getByRole('button', { name: 'Métricas y escenarios guardados', exact: true });
      await expect(escenarios).toBeVisible();
      if ((await escenarios.getAttribute('aria-expanded')) === 'false') await escenarios.click();
      await expect(escenarios).toHaveAttribute('aria-expanded', 'true');
      const plan = page.locator('fin-metricas-del-simulador');
      await expect(plan.locator('[data-tour=planificacion-nombre-escenario] input')).toBeVisible();
      expect(await revisarCampos(page, plan, 'Planificación, escenarios ' + width, true)).toBeGreaterThanOrEqual(1);
      const nombreEscenario = plan.locator('[data-tour=planificacion-nombre-escenario] input');
      await nombreEscenario.fill('Escenario de prueba');
      await expect(nombreEscenario).toBeFocused();
      await expect(nombreEscenario).toHaveValue('Escenario de prueba');
      await ir(page, 'reports?vista=builder');
      const informe = page.locator('[data-slot=creador-de-informe]');
      await expect(informe.locator('input').first()).toBeVisible();
      expect(await revisarCampos(page, informe, 'Reportes, editor ' + width, true)).toBeGreaterThanOrEqual(1);
    });

    test('usuario y contraseña del acceso local, sin enviar el formulario', async ({ browser }) => {
      const contexto = await browser.newContext({
        viewport: { width, height },
        reducedMotion: 'reduce',
        locale: 'es-CO',
        // Playwright aplica el storageState propietario del proyecto por defecto.
        // El acceso sin inicio de sesión exige un contexto explícitamente anónimo.
        storageState: { cookies: [], origins: [] },
      });
      try {
        await prepararContexto(contexto);
        // El API local del carril ofrece contraseña; no simular métodos ni enviar credenciales.
        const login = await contexto.newPage();
        await login.goto(webUrl + '/login');
        const acceso = login.locator('form').filter({ has: login.locator('input[name=password]') });
        await expect(acceso.locator('input[name=userName]')).toBeEditable({ timeout: 30_000 });
        await expect(acceso.locator('input[name=password]')).toBeEditable();
        expect(await revisarCampos(login, acceso, 'Acceso ' + width, true)).toBe(2);
        const usuario = acceso.locator('input[name=userName]');
        const clave = acceso.locator('input[name=password]');
        await usuario.fill('prueba-cursor-tableta');
        await expect(usuario).toBeFocused();
        await expect(usuario).toHaveValue('prueba-cursor-tableta');
        await clave.fill('clave-ficticia-no-enviada');
        await expect(clave).toBeFocused();
        await expect(clave).toHaveValue('clave-ficticia-no-enviada');
      } finally {
        await contexto.close();
      }
    });
  });
}
