import { identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { generarNotificacionDeRoles } from '../support/notificaciones';
import { nombres } from '../support/semilla';
import { abrirTablero } from '../support/tablero';
import { atajo, dialogo, guardarMovimiento, ir } from '../support/ui';

const corrida = identificadorDeCorrida;

const nombreDeMes =
  /(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre) (de )?\d{4}/i;

test.describe.configure({ mode: 'serial' });

test.describe('Secciones', () => {
  test('notificaciones: marcar una notificación como leída', async ({ page, vigilancia }) => {
    await generarNotificacionDeRoles(page);
    await ir(page, 'notifications');
    const marcar = page.getByRole('button', { name: /^Marcar como leída:/ }).first();
    await expect(marcar).toBeVisible();
    const marca = vigilancia.marca();
    await marcar.click();
    await expect.poll(() => vigilancia.exitosasDesde(marca).length).toBeGreaterThan(0);
  });

  test('notificaciones: marcar todas como leídas deja la lista sin pendientes', async ({ page, vigilancia }) => {
    await generarNotificacionDeRoles(page);
    await ir(page, 'notifications');
    await expect(page.getByRole('button', { name: /^Marcar como leída:/ }).first()).toBeVisible();
    const marca = vigilancia.marca();
    await page.getByRole('button', { name: 'Marcar como leídas' }).click();
    await expect.poll(() => vigilancia.exitosasDesde(marca).length).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: /^Marcar como leída:/ })).toHaveCount(0);
  });

  test('preferencias: cambiar el idioma a inglés y volver a español', async ({ page }) => {
    await ir(page, 'settings');
    await page.locator('[data-slot=select-trigger][aria-label^="Idioma"]').click();
    await page
      .locator('[role=option]', { hasText: /English/ })
      .first()
      .click();
    try {
      await expect(page.locator('nav, [data-slot=sidebar]').first()).toContainText(/Transactions/);
    } finally {
      await page.locator('[data-slot=select-trigger][aria-label^="Language"]').click();
      await page
        .locator('[role=option]', { hasText: /Español/ })
        .first()
        .click();
    }
    await expect(page.locator('nav, [data-slot=sidebar]').first()).toContainText(/Movimientos/);
  });

  test('reportes: exportar descarga un archivo', async ({ page }) => {
    await ir(page, 'reports');
    const descarga = page.waitForEvent('download');
    await page
      .getByRole('button', { name: /Exportar|Descargar|CSV/i })
      .first()
      .click();
    expect((await descarga).suggestedFilename()).not.toBe('');
  });

  test('CAL-04 calendario: avanzar y retroceder de mes', async ({ page }) => {
    await ir(page, 'calendar');
    const titulo = async () => (await page.locator('main').innerText()).match(nombreDeMes)?.[0] ?? '';
    await expect.poll(titulo).not.toBe('');
    const antes = await titulo();
    await page.getByRole('button', { name: 'Periodo siguiente' }).click();
    await expect.poll(titulo).not.toBe(antes);
    await page.getByRole('button', { name: 'Periodo anterior' }).click();
    await expect.poll(titulo).toBe(antes);
  });

  test('CAL-07 los movimientos del día se leen completos y el día abre su detalle', async ({ page }) => {
    await ir(page, 'calendar');
    await page.locator('[data-tour=calendario-hoy]').click();
    const dia = page
      .locator('[data-slot=calendar-day]')
      .filter({ has: page.locator('[data-slot^=importe-]') })
      .first();
    await expect(dia).toBeVisible();
    const alturas = await dia.locator('span:not(.sr-only)').evaluateAll((lineas) =>
      lineas
        .filter((linea) => linea.checkVisibility())
        .map((linea) => ({
          alto: linea.getBoundingClientRect().height,
          renglon: parseFloat(getComputedStyle(linea).lineHeight),
        })),
    );
    expect(alturas.length, 'el día muestra sus movimientos').toBeGreaterThan(0);
    expect(
      alturas.filter(({ alto, renglon }) => alto + 0.5 < renglon),
      'líneas del día cortadas',
    ).toEqual([]);
    await dia.click();
    await expect(dia).toHaveAttribute('aria-pressed', 'true');
    const ficha = page.locator('[data-slot=movimientos-del-dia]');
    const inspectorDia = page.locator('app-inspector-dia');
    await expect(ficha).toBeVisible();
    await expect(inspectorDia).toHaveCount(0);
    await ficha.getByRole('button').first().click();
    await expect(page.getByText(/Detalle del movimiento/).first()).toBeVisible();
    await expect(inspectorDia).toHaveCount(0);
  });

  test('PER-01 personas muestra la moneda del saldo y el detalle de deudas con cuotas', async ({
    page,
    vigilancia,
  }) => {
    await ir(page, 'movements');
    await atajo(page, 'n', 'l');
    await dialogo(page).locator('input[name=termMonths]').fill('6');
    await dialogo(page).locator('input[name=monthlyRate]').fill('0');
    await guardarMovimiento(page, vigilancia, {
      monto: 60_000,
      descripcion: `E2E cuotas ${corrida}`,
      selecciones: { '¿A quién le prestaste?:': nombres.persona },
    });
    await ir(page, 'people');
    const fila = page
      .locator('main tbody tr')
      .filter({ hasText: nombres.persona })
      .filter({ hasText: /\$\s*[1-9]/ })
      .first();
    await expect(fila).toContainText('$');
    await fila.locator('[data-slot=fila-de-persona]').click();
    await page.locator('main').getByRole('button', { name: 'Ver detalle', exact: true }).click();
    const inspector = page.locator('[data-slot=inspector-persona-ultra]');
    await inspector
      .locator('[data-tour=persona-prestamo-detalle]')
      .filter({ hasText: `E2E cuotas ${corrida}` })
      .click();
    const avance = inspector.locator('[data-slot=avance-del-prestamo]');
    await expect(avance.locator('[data-slot=cuotas-por-pagar-del-prestamo]')).toHaveText('6');
    await expect(inspector.locator('[data-slot=condiciones-del-prestamo]')).toBeVisible();
  });

  test('DAS-05 crear un tablero nuevo', async ({ page, vigilancia }) => {
    await abrirTablero(page);
    await page
      .getByRole('button', { name: /Nuevo tablero/i })
      .first()
      .click();
    await page.getByRole('textbox', { name: 'Nombre del tablero' }).fill(`E2E tablero ${corrida}`);
    const marca = vigilancia.marca();
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect.poll(() => vigilancia.exitosasDesde(marca, /POST .*dashboards/).length).toBeGreaterThan(0);
  });

  test('planificación: guardar un plan de deudas como nuevo', async ({ page, vigilancia }) => {
    await ir(page, 'planning');
    await page
      .getByRole('button', { name: /Guardar como nuevo/i })
      .first()
      .click();
    await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill(`E2E plan deudas ${corrida}`);
    const marca = vigilancia.marca();
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect.poll(() => vigilancia.exitosasDesde(marca, /POST .*planning/).length).toBeGreaterThan(0);
  });

  test('reporte de error: el menú de perfil abre el formulario sin enviarlo', async ({ page }) => {
    await ir(page, 'dashboard');
    await page.locator('[data-slot=profile-trigger]').click();
    await page.locator('[data-tour="reportar"]:visible').click();
    await expect(dialogo(page)).toBeVisible();
    await page.keyboard.press('Escape');
  });
});
