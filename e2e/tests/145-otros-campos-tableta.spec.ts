import { expect, test, type Locator, type Page } from '../support/fixtures';
import { webUrl } from '../support/entorno';
import { abrirPaleta, atajo, dialogo, ir } from '../support/ui';

const EDITABLES =
  'input:not([type]), input:is([type=text],[type=search],[type=number],[type=email],[type=password],[type=tel],[type=url]), textarea';

async function revisarCampos(page: Page, raiz: Locator, etiqueta: string, comprobarFoco: boolean) {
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
      await atajo(page, 'n', 'c');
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

    test('buscador de Cuentas, Escenarios de Planificación y editor de Reportes', async ({ page }) => {
      test.setTimeout(90000);
      await ir(page, 'accounts');
      await expect(
        page
          .getByRole('textbox', { name: 'Buscar cuenta' })
          .or(page.getByRole('searchbox', { name: 'Buscar cuenta' }))
          .or(page.locator('input[aria-label="Buscar cuenta"]'))
          .first(),
      ).toBeVisible();
      expect(await revisarCampos(page, page.locator('main'), 'Buscar cuenta ' + width, false)).toBeGreaterThanOrEqual(
        1,
      );
      await ir(page, 'planning');
      const escenarios = page
        .getByRole('button', { name: 'Escenarios', exact: true })
        .or(page.getByRole('radio', { name: 'Escenarios', exact: true }))
        .or(page.getByRole('tab', { name: 'Escenarios', exact: true }))
        .first();
      await escenarios.click();
      const plan = page.locator('[data-slot=plan-tableta-escenarios]');
      await expect(plan.locator('input').first()).toBeVisible();
      expect(await revisarCampos(page, plan, 'Planificación, escenarios ' + width, true)).toBeGreaterThanOrEqual(1);
      await ir(page, 'reports?vista=builder');
      const informe = page.locator('[data-slot=creador-de-informe]');
      await expect(informe.locator('input').first()).toBeVisible();
      expect(await revisarCampos(page, informe, 'Reportes, editor ' + width, true)).toBeGreaterThanOrEqual(1);
    });

    test('usuario y contraseña del acceso local, sin enviar el formulario', async ({ browser }) => {
      const contexto = await browser.newContext({ viewport: { width, height } });
      try {
        // Render the password variant without enabling a login provider or submitting credentials.
        await contexto.route('**/api/v1/auth/methods', (route) =>
          route.fulfill({
            json: { google: false, password: true },
            headers: {
              'access-control-allow-origin': new URL(webUrl).origin,
              'access-control-allow-credentials': 'true',
            },
          }),
        );
        const login = await contexto.newPage();
        await login.goto(webUrl + '/login');
        const acceso = login.locator('form').filter({ has: login.locator('input[name=password]') });
        await expect(acceso.locator('input[name=password]')).toBeVisible();
        expect(await revisarCampos(login, acceso, 'Acceso ' + width, true)).toBe(2);
      } finally {
        await contexto.close();
      }
    });
  });
}
