import { limitadoSin } from '../support/roles';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Dashboard filtra la historia de caja y permite guardar otra gráfica en Estadística', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'dashboard?vista=estadistica');
  const panel = page.locator('[data-slot="inicio-estadistica"]');
  await expect(panel.locator('[data-slot="estadistica-campana"]')).toBeVisible();
  const caja = panel.locator('[data-slot="escenario-estadistico"]');
  await expect(caja.getByRole('heading', { name: 'Caja por movimientos registrados' })).toBeVisible();
  await expect(caja.locator('input[type="number"]')).toHaveCount(0);
  const historial = caja.locator('[data-slot="caja-estadistica-History"]');
  await historial.getByRole('button', { name: /^6 mes/ }).click();
  await expect(historial.getByRole('button', { name: /^6 mes/ })).toHaveAttribute('aria-pressed', 'true');

  const coleccion = panel.locator('[data-slot="estadistica-coleccion"]');
  await panel.locator('[data-slot="estadistica-agregar-grafica"]').click();
  const dialogo = page.getByRole('dialog', { name: 'Agregar gráfica' });
  await dialogo.getByRole('radio', { name: 'Banda histórica de compras' }).click();
  await dialogo.locator('input[name="widgetTitle"]').fill('Banda demo editable');
  const guardado = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && r.url().endsWith('/preferences/dashboard-layout') && r.ok(),
  );
  await dialogo.getByRole('button', { name: 'Agregar widget' }).click();
  await guardado;
  await expect(coleccion.getByText('Banda demo editable', { exact: true })).toBeVisible();
  await page.reload();
  await expect(coleccion.getByText('Banda demo editable', { exact: true })).toBeVisible();
});

test('Estadística guarda la distribución y la correlación con permiso de familia', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'dashboard?vista=estadistica');
  const panel = page.locator('[data-slot="inicio-estadistica"]');
  const coleccion = panel.locator('[data-slot="estadistica-coleccion"]');
  for (const [tipo, titulo] of [
    ['Distribución histórica de gastos', 'Distribución ficticia'],
    ['Correlación de gastos', 'Correlación ficticia'],
  ] as const) {
    await panel.locator('[data-slot="estadistica-agregar-grafica"]').click();
    const dialogo = page.getByRole('dialog', { name: 'Agregar gráfica' });
    await dialogo.getByRole('radio', { name: tipo, exact: true }).click();
    await dialogo.locator('input[name="widgetTitle"]').fill(titulo);
    const guardado = page.waitForResponse(
      (r) => r.request().method() === 'PUT' && r.url().endsWith('/preferences/dashboard-layout') && r.ok(),
    );
    await dialogo.getByRole('button', { name: 'Agregar widget' }).click();
    await guardado;
    await expect(coleccion.getByText(titulo, { exact: true })).toBeVisible();
  }
  await page.reload();
  await expect(coleccion.getByText('Distribución ficticia', { exact: true })).toBeVisible();
  await expect(coleccion.getByText('Correlación ficticia', { exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Personalizar', exact: true }).click();
  const distribucion = coleccion.locator('fin-flow-item').filter({ hasText: 'Distribución ficticia' });
  const correlacion = coleccion.locator('fin-flow-item').filter({ hasText: 'Correlación ficticia' });
  const id = await distribucion.getAttribute('data-flow-id');
  const otra = await correlacion.getAttribute('data-flow-id');
  const ids = () =>
    coleccion.locator('fin-flow-item').evaluateAll((nodos) => nodos.map((n) => n.getAttribute('data-flow-id')));
  const persistencia = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && r.url().endsWith('/preferences/dashboard-layout') && r.ok(),
  );
  await correlacion.getByRole('button', { name: /Arrastra para mover/ }).press('ArrowLeft');
  await persistencia;
  await expect
    .poll(async () => {
      const actuales = await ids();
      return actuales.includes(otra) && actuales.includes(id) && actuales.indexOf(otra) < actuales.indexOf(id);
    })
    .toBe(true);
  await page.reload();
  await expect
    .poll(async () => {
      const actuales = await ids();
      return actuales.includes(otra) && actuales.includes(id) && actuales.indexOf(otra) < actuales.indexOf(id);
    })
    .toBe(true);
  await panel.getByRole('button', { name: 'Personalizar', exact: true }).click();
  const campana = coleccion.locator('[data-flow-id="estadistica:campana"]');
  await expect(campana.getByRole('slider', { name: 'Arrastra para cambiar el ancho' })).toBeVisible();
  await expect(coleccion.locator('[data-flow-id="estadistica:caja"]').getByRole('slider').first()).toBeVisible();
  const deslizador = campana.getByRole('slider', { name: 'Arrastra para cambiar el ancho' });
  const ancho = Number(await deslizador.getAttribute('aria-valuenow'));
  const nuevaPersistencia = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && r.url().endsWith('/preferences/dashboard-layout') && r.ok(),
  );
  await deslizador.press('ArrowLeft');
  await nuevaPersistencia;
  await page.reload();
  await panel.getByRole('button', { name: 'Personalizar', exact: true }).click();
  await expect(deslizador).toHaveAttribute('aria-valuenow', String(ancho - 1));
});

test('Estadística oculta ambas opciones sin permiso de distribuciones', async ({ apiComo, paginaComo }) => {
  const administrador = await apiComo('superadmin');
  const permiso = 'graficas.familias.distribuciones.ver';
  await limitadoSin(administrador, permiso);
  const limitado = await apiComo('limitado');
  const sesion = await limitado.exigir('GET', '/api/v1/session');
  expect(sesion.permissions).not.toContain(permiso);
  const page = await paginaComo('limitado');
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'dashboard?vista=estadistica');
  const panel = page.locator('[data-slot="inicio-estadistica"]');
  await panel.locator('[data-slot="estadistica-agregar-grafica"]').click();
  await expect(page.locator('[data-slot="estadistica-campana"]')).toHaveCount(0);
  const dialogo = page.getByRole('dialog', { name: 'Agregar gráfica' });
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByRole('radio', { name: 'Distribución histórica de gastos', exact: true })).toHaveCount(0);
  await expect(dialogo.getByRole('radio', { name: 'Correlación de gastos', exact: true })).toHaveCount(0);
});

test('Estadística conserva el flujo guardado y muestra la diferencia del mes cerrado', async ({ page, semilla }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  const hoy = new Date();
  const mes = (desfase: number) =>
    new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() + desfase, 1)).toISOString().slice(0, 7);
  const id = '2ebe60bf-5f39-4cc9-95f0-2e6426f03175';
  const plan = {
    id,
    name: 'Plan histórico ficticio',
    isMine: true,
    layoutJson: JSON.stringify({
      version: 1,
      fotosDelPlan: [
        {
          id: 'antes-del-mes',
          nombre: 'Primera proyección',
          fecha: mes(-2) + '-20',
          moneda: 'COP',
          meses: [
            { mes: mes(-1), previsto: 100000 },
            { mes: mes(0), previsto: 150000 },
          ],
        },
      ],
    }),
  };
  await page.route('**/api/v1/planning/plans/*', (route) =>
    route.fulfill({ json: route.request().url().endsWith('/debts') ? [plan] : [] }),
  );
  await page.route('**/api/v1/planning/plans/debts/' + id, (route) => route.fulfill({ json: plan }));
  const movimientos = [130000, 290000].map((monto, i) => {
    const date = mes(i - 1) + '-08';
    return {
      id: id.slice(0, -1) + i,
      date,
      kind: 1,
      effect: 1,
      flow: 1,
      origin: 0,
      createdAt: date + 'T12:00:00Z',
      description: i === 0 ? 'Ingreso confirmado del cierre' : 'Ingreso mes en curso',
      amount: {
        base: { amount: String(monto), currency: 'COP' },
        original: { amount: String(monto), currency: 'COP' },
        rate: '1',
        rateAsOf: date,
      },
      links: { account: semilla.cuentas.ahorros },
      linkNames: { account: { id: semilla.cuentas.ahorros, name: 'Ahorros de prueba' } },
      reversalOf: null,
      reversedBy: null,
    };
  });
  await page.route('**/api/v1/movements/search', (route) =>
    route.fulfill({ json: { items: movimientos, page: 1, size: 100, total: 2, totalPages: 1, hasNext: false } }),
  );
  await ir(page, 'dashboard?vista=estadistica');
  const panel = page.locator('[data-slot="estadistica-proyectado-real"]');
  await panel.getByRole('button', { name: 'Comparar cierres' }).click();
  await expect(panel.getByText('COP 30.000', { exact: true })).toBeVisible();
  await expect(panel.getByText(/30\s*%/)).toBeVisible();
  await expect(panel.getByText('Ingreso confirmado del cierre', { exact: true })).toBeVisible();
  await expect(panel.getByText('Ingreso mes en curso', { exact: true })).toHaveCount(0);
});
