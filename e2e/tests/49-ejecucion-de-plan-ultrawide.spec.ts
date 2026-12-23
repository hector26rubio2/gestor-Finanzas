import { expect, test } from '../support/fixtures';
import { identificadorDeCorrida } from '../support/entorno';
import { dialogo, elegir, ir } from '../support/ui';
import { nombres } from '../support/semilla';

const ruta = '/api/v1/planning/execution/purchases';
const diaLocal = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());

test('publica y vuelve a abrir pendientes sin tocar el libro; el vínculo conserva el movimiento existente', async ({
  page,
  apiComo,
  semilla,
}) => {
  const api = await apiComo('superadmin');
  const nombre = 'Plan de compra ' + identificadorDeCorrida;
  const movimientoNombre = 'Gasto ejecutado ' + identificadorDeCorrida;
  const date = diaLocal();
  const mes = date.slice(0, 7) + '-01';
  const plan = await api.exigir<{ id: string }>('POST', '/api/v1/planning/plans/purchases', {
    name: nombre,
    layoutJson: JSON.stringify({ version: 1, compra: { nombre, monto: 120000, cuotas: 1, tasa: 0, mes: 0 } }),
  });
  const resumen = async () => {
    const p = await api.exigir('POST', '/api/v1/movements/search', { page: { page: 1, size: 5 }, filter: {} });
    return { total: p.total, totals: p.totals };
  };
  await page.setViewportSize({ width: 2560, height: 1080 });
  const gastoEnDashboard = async () => {
    await ir(page, 'dashboard');
    const kpi = page
      .locator('[data-visual=indicadores] fin-indicador')
      .filter({ has: page.getByText('Gastos', { exact: true }) });
    const cifra = kpi.locator('[data-slot=cifra-del-indicador]');
    await expect(cifra).toBeVisible();
    return Number((await cifra.innerText()).replace(/[^0-9]/g, ''));
  };
  const gastoAntes = await gastoEnDashboard();
  const antes = await resumen();
  const [anioActual, mesActual] = mes.split('-').map(Number);
  const mesSiguiente = new Date(Date.UTC(anioActual, mesActual, 1)).toISOString().slice(0, 10);
  const action = {
    key: 'compra-uno',
    type: 'compra',
    month: mesSiguiente,
    name: nombre,
    amount: 120000,
    currency: 'COP',
  };
  const body = {
    planId: plan.id,
    actions: [action, { ...action, month: mes, key: 'compra-dos', name: 'No duplicar ' + identificadorDeCorrida }],
  };
  const publicadas = await api.exigir('POST', ruta, body);
  expect(publicadas).toHaveLength(2);
  expect(await api.exigir('POST', ruta, body)).toEqual(publicadas);
  expect(await resumen()).toEqual(antes);
  expect(await gastoEnDashboard()).toBe(gastoAntes);

  const m = await api.exigir('POST', '/api/v1/movements', {
    date,
    kind: 2,
    effect: 2,
    flow: 2,
    amount: { amount: '115000', currency: 'COP' },
    links: { account: semilla.cuentas.ahorros, category: semilla.catalogos.mercado },
    description: movimientoNombre,
    idempotencyKey: movimientoNombre,
  });
  const nuevoTotal = await resumen();
  expect(nuevoTotal.total).toBe(antes.total + 1);
  const first = publicadas.find((a: { key: string }) => a.key === 'compra-uno');
  const second = publicadas.find((a: { key: string }) => a.key === 'compra-dos');
  const confirmada = await api.exigir('POST', ruta + '/' + first.id + '/confirm', { movementId: m.id });
  expect(confirmada).toMatchObject({
    month: mesSiguiente,
    movementId: m.id,
    amount: 120000,
    actualAmount: 115000,
    actualDate: date,
  });
  expect(await api.exigir('POST', ruta + '/' + first.id + '/confirm', { movementId: m.id })).toEqual(confirmada);
  expect(
    (await api.llamar('POST', ruta + '/' + second.id + '/confirm', { movementId: m.id })).estado,
  ).toBeGreaterThanOrEqual(400);
  expect(await resumen()).toEqual(nuevoTotal);
  expect(await api.exigir('GET', '/api/v1/movements/' + m.id)).toMatchObject({
    id: m.id,
    date,
    description: movimientoNombre,
    links: { category: semilla.catalogos.mercado },
  });

  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'calendar');
  await expect(page.locator('[data-slot=calendario-ultra]')).toBeVisible();
  const pendientes = page.locator('[data-slot=pendientes-del-plan-calendario]');
  await expect(pendientes).toBeVisible();
  await pendientes.locator('summary').click();
  await expect(pendientes).toContainText(second.name);
  await expect(pendientes).not.toContainText(first.name);
  await pendientes.getByRole('link', { name: 'Ver ejecución del plan' }).click();
  await page.getByRole('tab', { name: 'Compra', exact: true }).click();
  await page.getByRole('tab', { name: 'Seguimiento', exact: true }).click();
  const panel = page.locator('fin-ejecucion-del-plan');
  await expect(panel.getByRole('row', { name: new RegExp(nombre) })).toContainText('115.000');
  await expect(panel.getByRole('row', { name: new RegExp(nombre) })).toContainText('Cumplida');
  await expect(panel.getByRole('row', { name: new RegExp(second.name) })).toContainText('Pendiente');
  const pendiente = panel.getByRole('row', { name: new RegExp(second.name) });
  await pendiente.getByRole('button', { name: new RegExp('Registrar ' + second.name) }).click();
  await page.getByRole('button', { name: 'Abrir formulario de registro' }).click();
  const formulario = dialogo(page);
  await expect(formulario.locator('input[name=description]')).toHaveValue(second.name);
  await formulario.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(formulario).toBeHidden();
  expect(await resumen()).toEqual(nuevoTotal);
  await expect(pendiente).toContainText('Pendiente');

  await page.getByRole('button', { name: 'Abrir formulario de registro' }).click();
  await expect(formulario).toBeVisible();
  await elegir(formulario, 'Categoría', nombres.mercado);
  await formulario.locator('input[name=description]').fill(second.name);
  await formulario.locator('[data-tour=form-guardar]').click();
  await expect(formulario).toBeHidden();
  await expect(pendiente).toContainText('Cumplida');
  const guardadas = await api.exigir('GET', ruta);
  const guardada = guardadas.find((a: { id: string }) => a.id === second.id);
  expect(guardada).toMatchObject({ amount: 120000, actualAmount: 120000 });
  expect(guardada.movementId).toBeTruthy();
  const movimientoNuevo = await api.exigir('GET', '/api/v1/movements/' + guardada.movementId);
  expect(movimientoNuevo.links.category).toBe(semilla.catalogos.mercado);
  expect((await resumen()).total).toBe(nuevoTotal.total + 1);
  const repetido = await api.exigir('POST', '/api/v1/movements', {
    date: movimientoNuevo.date,
    kind: 2,
    effect: 2,
    flow: 2,
    amount: { amount: '120000', currency: 'COP' },
    links: { account: movimientoNuevo.links.account, category: semilla.catalogos.mercado },
    description: second.name,
    idempotencyKey: 'ejecucion-' + second.id,
  });
  expect(repetido.id).toBe(guardada.movementId);
  expect((await resumen()).total).toBe(nuevoTotal.total + 1);
  expect(await gastoEnDashboard()).toBe(gastoAntes + 115000 + 120000);
  await page.reload();
  await expect
    .poll(async () =>
      (await api.exigir('GET', ruta)).some(
        (a: { id: string; movementId: string }) => a.id === first.id && a.movementId === m.id,
      ),
    )
    .toBe(true);
});
for (const viewport of [
  { width: 1280, height: 720 },
  { width: 3440, height: 1440 },
]) {
  test(`Publicar plan a ${viewport.width} abre la vista previa y guarda solo las acciones elegidas`, async ({
    page,
    apiComo,
  }) => {
    const api = await apiComo('superadmin');
    const nombre = `Compra para publicar ${viewport.width} ${identificadorDeCorrida}`;
    const plan = await api.exigir<{ id: string }>('POST', '/api/v1/planning/plans/purchases', {
      name: nombre,
      layoutJson: JSON.stringify({
        version: 1,
        // La compra del mes siguiente se financia con una entrada ficticia prevista,
        // sin depender del día de corte ni crear un ingreso real en el libro.
        cambiosDeFlujo: [
          {
            id: 'ingreso-para-compra',
            nombre: 'Ingreso de prueba',
            tipo: 'ingreso',
            monto: 10000000,
            desde: 1,
            hasta: 1,
          },
        ],
        compra: { nombre, monto: 90000, cuotas: 1, tasa: 0, mes: 1 },
      }),
    });
    await page.setViewportSize(viewport);
    await ir(page, 'planning');
    await page.getByRole('tab', { name: 'Compra', exact: true }).click();
    const planes = page.getByRole('combobox', { name: /Mis planes/ });
    await planes.click({ timeout: 8000 });
    await page.getByRole('option', { name: new RegExp(nombre) }).click({ timeout: 8000 });
    const monto = page.locator('[data-slot=parametros-compra] input[finMonto]');
    await expect(monto).toHaveValue('90.000');
    const publicar = page.getByRole('button', { name: 'Publicar plan', exact: true });
    const previa = page.getByRole('region', { name: 'Publicar plan' });
    // Una modificación económica sí exige guardar; no debe crear pendientes.
    await monto.fill('90001');
    await publicar.click();
    await expect(previa).toContainText('Guarda primero una copia propia del plan');
    expect((await api.exigir<{ planId: string }[]>('GET', ruta)).filter((a) => a.planId === plan.id)).toHaveLength(0);
    await previa.getByRole('button', { name: 'Cerrar', exact: true }).click();
    await monto.fill('90000');
    await publicar.click();
    await expect(previa).toBeVisible();
    await expect(previa).toContainText('No cambia la caja');
    const opciones = previa.getByRole('checkbox');
    await expect(opciones.first()).toBeVisible();
    await opciones.first().check();
    for (const opcion of (await opciones.all()).slice(1)) await opcion.uncheck();
    await previa.getByRole('button', { name: 'Crear pendientes', exact: true }).click();
    await expect(previa).toBeHidden();
    const acciones = await api.exigir<{ planId: string; movementId?: string }[]>('GET', ruta);
    const propias = acciones.filter((a) => a.planId === plan.id);
    expect(propias).toHaveLength(1);
    expect(propias[0].movementId).toBeNull();
  });
}
test('abono de tarjeta y aporte se vinculan como operaciones financieras, no como consumo', async ({
  apiComo,
  semilla,
}) => {
  const api = await apiComo('superadmin');
  const date = diaLocal();
  const month = date.slice(0, 7) + '-01';
  const amount = { amount: '30000', currency: 'COP' };
  const cuentas = semilla.cuentas.ahorros;
  const inversiones = await api.exigir<{ id: string; name: string }[]>('GET', '/api/v1/investments');
  const inversion = inversiones.find((i) => i.name === nombres.inversion);
  expect(inversion).toBeTruthy();
  const publicar = async (tipo: string, nombre: string, accion: string, targetId: string) => {
    const plan = await api.exigir<{ id: string }>('POST', '/api/v1/planning/plans/' + tipo, {
      name: nombre + identificadorDeCorrida,
      layoutJson: '{"version":1}',
    });
    const path = '/api/v1/planning/execution/' + tipo;
    const [a] = await api.exigir<{ id: string }[]>('POST', path, {
      planId: plan.id,
      actions: [{ key: tipo, type: accion, month, name: nombre, amount: 30000, currency: 'COP', targetId }],
    });
    return { id: a.id, path };
  };
  const abono = await publicar('debts', 'Abono tarjeta E2E ', 'abono', semilla.tarjeta);
  const aporte = await publicar('investments', 'Aporte inversión E2E ', 'inversion', inversion!.id);
  const pago = await api.exigir('POST', '/api/v1/operations/card-payments', {
    date,
    amount,
    account: cuentas,
    card: semilla.tarjeta,
    idempotencyKey: 'ejecucion-' + abono.id,
  });
  const tarjeta = pago.legs.find((p: { links: { card?: string } }) => p.links.card === semilla.tarjeta);
  const efectivo = pago.legs.find((p: { links: { account?: string } }) => p.links.account === cuentas);
  expect(tarjeta.effect).toBe(0);
  const abonoUrl = abono.path + '/' + abono.id + '/confirm';
  expect((await api.llamar('POST', abonoUrl, { movementId: efectivo.id })).estado).toBeGreaterThanOrEqual(400);
  expect(await api.exigir('POST', abonoUrl, { movementId: tarjeta.id })).toMatchObject({
    movementId: tarjeta.id,
    actualAmount: 30000,
  });
  const op = await api.exigir('POST', '/api/v1/investments/' + inversion!.id + '/operations', {
    type: 1,
    date,
    amount,
    account: cuentas,
    idempotencyKey: 'ejecucion-' + aporte.id,
  });
  expect(op.movement).toBeTruthy();
  expect(await api.exigir('GET', '/api/v1/movements/' + op.movement)).toMatchObject({ effect: 0, kind: 30 });
  expect(
    await api.exigir('POST', aporte.path + '/' + aporte.id + '/confirm', { movementId: op.movement }),
  ).toMatchObject({
    movementId: op.movement,
    actualAmount: 30000,
  });
});
