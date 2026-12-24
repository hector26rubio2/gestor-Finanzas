import { expect, test } from '../support/fixtures';
import { apiUrl, webUrl, identificadorDeCorrida } from '../support/entorno';
import { analizarAxe, desbordeHorizontal } from '../support/auditoria';
import { ir } from '../support/ui';

const local = () =>
  /^finanzas_e2e_planrep_mobile_\d+$/.test(process.env.E2E_DB_NAME ?? '') &&
  [apiUrl, webUrl].every((url) => new URL(url).hostname === 'localhost');
const ruta = '/api/v1/planning/execution/purchases';
const tamanos = [
  [320, 640],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1024, 768],
] as const;
const custom = {
  name: 'Bosque QA',
  primary: '#146B42',
  accent: '#146B42',
  secondary: '#e1f3e7',
  text: '#143023',
  background: '#f2f8f4',
  surface: '#ffffff',
  border: '#8fa69a',
  radius: 12,
  custom: true,
};
test.use({ hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });

for (const tema of ['light', 'dark', 'custom'] as const) {
  test(`Paridad Plan/Reportes y pendientes lejanos: ${tema}`, async ({ page, apiComo }, info) => {
    test.setTimeout(240_000);
    test.skip(!local(), 'Solo PostgreSQL aislado de auditoría');
    const api = await apiComo('superadmin');
    const antes = await api.exigir<{
      language: string;
      theme: string;
      font: string;
      density: string;
      baseCurrency: string;
      customThemeJson?: string | null;
    }>('GET', '/api/v1/preferences');
    const nombre = `Pendiente futuro ${tema} ${identificadorDeCorrida}`;
    const futuro = new Date();
    futuro.setUTCMonth(futuro.getUTCMonth() + 8, 1);
    const mes = futuro.toISOString().slice(0, 7) + '-01';
    const mesVisible = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
      new Date(mes + 'T12:00:00Z'),
    );
    const plan = await api.exigir<{ id: string }>('POST', '/api/v1/planning/plans/purchases', {
      name: nombre,
      layoutJson: '{"version":1}',
    });
    const [accion] = await api.exigir<{ id: string; movementId: string | null }[]>('POST', ruta, {
      planId: plan.id,
      actions: [{ key: 'futuro', name: nombre, type: 'compra', month: mes, amount: 760500, currency: 'COP' }],
    });
    expect(accion.movementId).toBeNull();
    const evidencia: unknown[] = [];
    try {
      await api.exigir('PUT', '/api/v1/preferences', {
        ...antes,
        theme: tema === 'custom' ? 'light' : tema,
        customThemeJson: tema === 'custom' ? JSON.stringify(custom) : null,
      });
      for (const [width, height] of tamanos) {
        await page.setViewportSize({ width, height });
        await ir(page, 'movements');
        const compromisos = page.locator('app-movimientos-compromisos');
        const expandir = compromisos.locator('[data-slot=compromisos-alternar]');
        await expect(expandir).toBeVisible();
        if ((await expandir.getAttribute('aria-expanded')) === 'false') await expandir.click();
        const pendiente = compromisos.locator('[data-slot=compromiso]').filter({ hasText: nombre });
        await expect(pendiente).toHaveCount(1);
        await expect(pendiente).toContainText(mesVisible);
        await expect(pendiente).toContainText('760.500');
        await pendiente.scrollIntoViewIfNeeded();
        await pendiente.click();
        const ejecucion = page.locator('fin-ejecucion-del-plan');
        await expect(ejecucion).toContainText(nombre);
        await expect(ejecucion).toContainText(mesVisible);
        await expect(ejecucion).toContainText('760.500');
        await expect(ejecucion.getByRole('button', { name: /^Registrar / })).toBeVisible();
        await expect(ejecucion.getByRole('button', { name: /^Vincular movimiento a / })).toBeVisible();
        await expect(ejecucion.locator('[data-slot=ejecucion-plan-compacta]')).toBeVisible();
        await expect(ejecucion.locator('table')).toHaveCount(0);
        expect(await ejecucion.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        await page.keyboard.press('Escape');
        await expect(ejecucion).toBeHidden();

        await ir(page, 'planning');
        const movil = width < 600;
        const planApp = page.locator(movil ? 'app-planning-movil' : 'app-planning-tableta');
        await expect(planApp).toBeVisible();
        if (movil) await planApp.locator('[data-slot=abrir-simulador]').click();
        const simulador = movil ? page.locator('[data-slot=simulador-en-hoja]') : planApp;
        await simulador.getByRole('tab', { name: 'Compra', exact: true }).click();
        const nav = simulador.locator('[data-slot=navegacion-principal-plan]');
        await expect(nav.getByRole('tab')).toHaveCount(7);
        const axePlan = await analizarAxe(page);
        expect(
          axePlan.filter((a) =>
            ['button-name', 'select-name', 'label', 'aria-command-name', 'aria-input-field-name'].includes(a.id),
          ),
        ).toEqual([]);
        if (movil) await page.keyboard.press('Escape');

        const red: { path: string; ms: number }[] = [];
        const observar = (r: import('@playwright/test').Request) => {
          const url = new URL(r.url());
          if (url.pathname.startsWith('/api/v1/')) red.push({ path: url.pathname, ms: r.timing().responseEnd });
        };
        page.on('requestfinished', observar);
        await ir(page, 'reports?meses=6');
        const reportes = page.locator(movil ? '[data-slot=reportes-movil]' : 'app-reports-tableta');
        await expect(reportes).toBeVisible();
        await reportes.getByRole('tab', { name: 'Explorador', exact: true }).click();
        page.off('requestfinished', observar);
        const comp = reportes.locator('[data-slot=comparacion-explorador-plegable]');
        await expect(comp).toBeVisible();
        await comp.locator('summary').click();
        const filtros = comp.locator('[data-slot=comparacion-periodica-filtros]');
        await expect(filtros).toBeVisible();
        const cajas = await filtros
          .getByRole('combobox')
          .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
        expect(cajas.length).toBeGreaterThanOrEqual(4);
        for (const c of cajas) expect(c.height).toBeGreaterThanOrEqual(44);
        for (let i = 0; i < cajas.length; i++)
          for (let j = i + 1; j < cajas.length; j++) {
            const a = cajas[i],
              b = cajas[j];
            expect(a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y).toBe(
              false,
            );
          }
        const axeReportes = await analizarAxe(page);
        expect(
          axeReportes.filter((a) =>
            ['button-name', 'select-name', 'label', 'aria-command-name', 'aria-input-field-name'].includes(a.id),
          ),
        ).toEqual([]);
        const overflow = await desbordeHorizontal(page);
        expect(overflow.scroll - overflow.vista).toBeLessThanOrEqual(1);
        evidencia.push({ width, height, tema, axePlan, axeReportes, red, overflow, mesVisible });
        await info.attach(`${tema}-${width}x${height}`, {
          body: JSON.stringify(evidencia.at(-1), null, 2),
          contentType: 'application/json',
        });
      }
      expect(
        (await api.exigir<{ id: string; movementId: string | null }[]>('GET', ruta)).find((a) => a.id === accion.id)
          ?.movementId,
      ).toBeNull();
    } finally {
      await api.exigir('PUT', '/api/v1/preferences', antes);
      await api.exigir('DELETE', `/api/v1/planning/plans/purchases/${plan.id}?pendingActions=delete`);
    }
  });
}

test('Borrar plan elimina solo pendientes explícitos y conserva vínculo contable confirmado', async ({
  apiComo,
  semilla,
}) => {
  test.skip(!local(), 'Solo PostgreSQL aislado de auditoría');
  const api = await apiComo('superadmin');
  const nombre = `Plan histórico ${identificadorDeCorrida}`;
  const mes = new Date().toISOString().slice(0, 7) + '-01';
  const plan = await api.exigir<{ id: string }>('POST', '/api/v1/planning/plans/purchases', {
    name: nombre,
    layoutJson: '{"version":1}',
  });
  const acciones = await api.exigir<{ id: string; key: string; movementId: string | null }[]>('POST', ruta, {
    planId: plan.id,
    actions: [
      { key: 'real', name: nombre + ' real', type: 'compra', month: mes, amount: 123000, currency: 'COP' },
      { key: 'pendiente', name: nombre + ' pendiente', type: 'compra', month: mes, amount: 456000, currency: 'COP' },
    ],
  });
  const real = acciones.find((a) => a.key === 'real')!;
  const pendiente = acciones.find((a) => a.key === 'pendiente')!;
  const movimiento = await api.exigir<{ id: string }>('POST', '/api/v1/movements', {
    date: new Date(Date.now() - 86_400_000).toISOString().slice(0, 10),
    kind: 2,
    effect: 2,
    flow: 2,
    amount: { amount: '123000', currency: 'COP' },
    links: { account: semilla.cuentas.ahorros, category: semilla.catalogos.mercado },
    description: nombre,
    idempotencyKey: `plan-real-${identificadorDeCorrida}`,
  });
  const confirmado = await api.exigir('POST', `${ruta}/${real.id}/confirm`, { movementId: movimiento.id });
  const libroAntes = await api.exigir('GET', `/api/v1/movements/${movimiento.id}`);
  const borradoIncorrecto = await api.llamar(
    'DELETE',
    `/api/v1/planning/plans/purchases/${plan.id}?pendingActions=incorrecto`,
  );
  expect(borradoIncorrecto.estado).toBe(400);
  await api.exigir('DELETE', `/api/v1/planning/plans/purchases/${plan.id}?pendingActions=delete`);
  const despues = await api.exigir<{ id: string; movementId: string | null }[]>('GET', ruta);
  expect(despues.find((a) => a.id === real.id)).toEqual(confirmado);
  expect(despues.find((a) => a.id === pendiente.id)).toBeUndefined();
  expect(await api.exigir('GET', `/api/v1/movements/${movimiento.id}`)).toEqual(libroAntes);
});
