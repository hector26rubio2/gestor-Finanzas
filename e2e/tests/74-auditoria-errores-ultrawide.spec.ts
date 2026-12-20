import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { expect, test, type Locator, type Page } from '../support/fixtures';
import { generarNotificacionDeRoles } from '../support/notificaciones';
import { elegir } from '../support/ui';

type Evento = { traceId: string; organizationId: string | null };
const apiAuditoria = '/api/v1/superadmin/audit';
const apiErrores = '/api/v1/superadmin/errors';
const tituloError = 'Error sintético de conciliación';
const abrirAdministracion = async (page: Page) => {
  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Administración', exact: true }).first().click();
  await expect(page).toHaveURL(/\/admin/);
};

async function comprobarPaneles(raiz: Locator, lateral: Locator) {
  const tabla = raiz.getByTestId('table-scroll');
  const cuadroTabla = (await tabla.boundingBox())!;
  const cuadroDetalle = (await lateral.boundingBox())!;
  const viewport = raiz.page().viewportSize()!;
  expect(cuadroTabla.width).toBeGreaterThan(cuadroDetalle.width);
  expect(cuadroTabla.x + cuadroTabla.width).toBeLessThan(cuadroDetalle.x);
  expect(cuadroDetalle.y + cuadroDetalle.height).toBeLessThanOrEqual(viewport.height);
  expect(await raiz.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(await tabla.evaluate((el) => getComputedStyle(el).overflowY)).toBe('auto');
  expect(await lateral.locator('.overflow-y-auto').evaluate((el) => getComputedStyle(el).overflowY)).toBe('auto');
}

for (const ancho of [2560, 3440]) {
  test(`Administración Ultrawide ${ancho}: filtros, errores y cronología exacta`, async ({ page }, info) => {
    await page.setViewportSize({ width: ancho, height: ancho === 2560 ? 1080 : 1440 });
    const sesion = await page.request.get(`${apiUrl}/api/v1/session`);
    expect(sesion.ok()).toBe(true);
    const organizacion = (await sesion.json()).organization.id as string;
    await generarNotificacionDeRoles(page);

    const resultado = await page.request.get(`${apiUrl}${apiAuditoria}`, {
      params: { organizationId: organizacion, page: 1, size: 10 },
    });
    expect(resultado.ok()).toBe(true);
    const { items } = (await resultado.json()) as { items: Evento[] };
    const evento = items.find((e) => e.traceId && e.organizationId === organizacion);
    expect(evento).toBeDefined();

    const reporte = await page.request.post(`${apiUrl}/api/v1/client-errors`, {
      data: {
        source: 'web',
        fingerprint: `error-admin-${identificadorDeCorrida}-${ancho}`,
        message: `${tituloError} ${ancho}`,
        traceId: evento!.traceId,
      },
    });
    expect(reporte.status()).toBe(202);
    const error = (await reporte.json()) as { id: string; traceId: string };
    expect(error.traceId).toBe(evento!.traceId);

    await abrirAdministracion(page);
    await page.locator('[data-seccion="errors"]').click();
    const errores = page.locator('[data-slot="errores-ultrawide"]');
    const detalleError = errores.locator('[data-slot="errores-detalle-ultrawide"]');
    await expect(errores.getByRole('table')).toBeVisible();
    await comprobarPaneles(errores, detalleError);
    const fila = errores.getByRole('row').filter({ hasText: `${tituloError} ${ancho}` });
    const botonFila = fila.getByRole('button').first();
    await expect(botonFila).toBeVisible();
    await botonFila.focus();
    await page.keyboard.press('Enter');
    await expect(fila).toHaveAttribute('aria-current', 'true');
    await expect(detalleError).toContainText(error.traceId);
    await expect(detalleError).toContainText(tituloError);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.locator('[data-slot="admin-ultra"]').screenshot({ path: info.outputPath(`errores-${ancho}.png`) });

    const estadoGuardado = page.waitForResponse((r) => r.url().endsWith(`${apiErrores}/${error.id}`) && r.ok());
    await elegir(detalleError, 'Estado del error', 'En análisis');
    await estadoGuardado;
    await elegir(page.locator('app-admin-errors-tab'), 'Filtrar errores por estado', 'En análisis');
    await expect(fila).toContainText('En análisis');
    const persistida = await page.request.get(`${apiUrl}${apiErrores}`, { params: { status: 'investigating' } });
    expect(persistida.ok()).toBe(true);
    expect(((await persistida.json()).items as Array<{ id: string }>).some((e) => e.id === error.id)).toBe(true);

    const peticion = page.waitForRequest((r) => {
      const url = new URL(r.url());
      return (
        url.pathname === apiAuditoria &&
        url.searchParams.get('traceId') === error.traceId &&
        url.searchParams.get('organizationId') === organizacion &&
        url.searchParams.get('exactTrace') === 'true'
      );
    });
    await detalleError.getByRole('button', { name: 'Ver todo lo que pasó en esta acción' }).click();
    await peticion;

    const auditoria = page.locator('[data-slot="auditoria-ultrawide"]');
    const detalle = auditoria.locator('[data-slot="auditoria-detalle-ultrawide"]');
    await expect(auditoria.getByRole('table')).toBeVisible();
    await comprobarPaneles(auditoria, detalle);
    await expect(detalle.getByRole('heading', { name: `Traza ${error.traceId}` })).toBeVisible();
    await expect(detalle.getByText(/Organización: Organización general/)).toBeVisible();
    await expect(detalle.getByText(/registros disponibles/)).toBeVisible();
    const eventos = detalle.locator('[data-slot="cronologia-de-solicitud"] li');
    const resultadoExacto = await page.request.get(`${apiUrl}${apiAuditoria}`, {
      params: { traceId: error.traceId, organizationId: organizacion, exactTrace: true, page: 1, size: 50 },
    });
    expect(resultadoExacto.ok()).toBe(true);
    const { total: totalExacto } = (await resultadoExacto.json()) as { total: number };
    expect(totalExacto).toBeGreaterThan(2);
    await expect(eventos).toHaveCount(totalExacto);
    await expect(eventos.filter({ hasText: 'Error de solicitud' }).first()).toBeVisible();
    await expect(eventos.filter({ hasText: 'Solicitud recibida' }).first()).toBeVisible();
    const respuesta = eventos.filter({ hasText: 'Respuesta HTTP registrada' }).first();
    await expect(respuesta).toContainText(/HTTP 204/);
    const momentos = await eventos.locator('time').evaluateAll((xs) => xs.map((el) => el.getAttribute('datetime')));
    const epoch = momentos.map((valor) => Date.parse(valor!));
    expect(epoch).toEqual([...epoch].sort((a, b) => a - b));
    await expect(page.getByText(/Mostrando todos los eventos de la traza/)).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.locator('[data-slot="admin-ultra"]').screenshot({ path: info.outputPath(`auditoria-${ancho}.png`) });

    await detalle.getByRole('button', { name: 'Cerrar traza' }).click();
    await expect(detalle.locator('[data-slot="traza-de-solicitud"]')).toHaveCount(0);
    await expect(auditoria.getByRole('table')).toBeVisible();
  });
}

test('Error con una sola entrada abre la traza sin inventar una acción de auditoría', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  const mensaje = 'Error sintético no vinculado a un evento de auditoría';
  const traceId = 'e2e-solo-' + identificadorDeCorrida;
  const reporte = await page.request.post(`${apiUrl}/api/v1/client-errors`, {
    data: { source: 'web', fingerprint: traceId, message: mensaje, traceId },
  });
  expect(reporte.status()).toBe(202);
  await abrirAdministracion(page);
  await page.locator('[data-seccion="errors"]').click();
  const error = page.getByRole('row').filter({ hasText: mensaje });
  await error.getByRole('button').click();
  await page.getByRole('button', { name: 'Ver todo lo que pasó en esta acción' }).click();

  const solicitud = page.locator('[data-slot="traza-de-solicitud"]');
  await expect(solicitud.getByRole('heading', { name: `Traza ${traceId}` })).toBeVisible();
  await expect(solicitud.getByText(/Hay un registro disponible/)).toBeVisible();
  const eventos = solicitud.locator('[data-slot="cronologia-de-solicitud"] li');
  await expect(eventos).toHaveCount(1);
  await expect(eventos.first()).toContainText('Error de solicitud');
});
