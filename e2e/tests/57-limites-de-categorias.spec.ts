import { identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { hoy, iniciarApi } from '../support/tablero';
import { ir } from '../support/ui';

type Aviso = { id: string; kind: string; readAt: string | null; payloadJson: string };
type Uso = { usage: { amount: string }; status: string };

test('el límite mensual usa gasto real, avisa una vez y refleja el exceso en Preferencias y Notificaciones', async ({
  page,
  semilla,
}) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  const api = await iniciarApi();
  const nombre = `Límite demo ${identificadorDeCorrida}`;
  const { id: categoria } = await api.exigir('POST', '/api/v1/categories', {
    name: nombre,
    type: 2,
    color: '#7c3aed',
    icon: 'cart',
  });
  const ruta = `/api/v1/budgets/${categoria}`;
  const limite = { monthlyLimit: { amount: '1000', currency: 'COP' } };
  const mover = (amount: number, clave: string) =>
    api.exigir('POST', '/api/v1/movements', {
      date: hoy(),
      kind: 2,
      effect: 2,
      flow: 2,
      amount: { amount: String(amount), currency: 'COP' },
      links: { account: semilla.cuentas.ahorros, category: categoria },
      description: `Gasto demo ${clave}`,
      idempotencyKey: `e2e-limite-${identificadorDeCorrida}-${clave}`,
    });
  const leerAvisos = async (): Promise<Aviso[]> =>
    ((await api.exigir('GET', '/api/v1/notifications')) as Aviso[]).filter(
      (n) => n.kind === 'budget.exceeded' && JSON.parse(n.payloadJson).categoryId === categoria,
    );

  await api.exigir('PUT', ruta, limite);
  await mover(1000, 'exacto');
  expect(await leerAvisos()).toHaveLength(0);

  const exceso = await mover(1, 'exceso');
  let avisos = await leerAvisos();
  expect(avisos).toHaveLength(1);
  expect(JSON.parse(avisos[0].payloadJson)).toMatchObject({
    categoryId: categoria,
    categoryName: nombre,
    asOf: hoy(),
    period: hoy().slice(0, 7),
    currency: 'COP',
    actual: 1001,
    limit: 1000,
    excess: 1,
  });

  const obtenerUso = async (): Promise<Uso> => {
    const presupuestos = (await api.exigir('GET', '/api/v1/budgets')) as { category: { id: string }; usage: Uso }[];
    return presupuestos.find((b) => b.category.id === categoria)!.usage;
  };
  expect(await obtenerUso()).toMatchObject({ usage: { amount: '1001' }, status: 'excedido' });
  await ir(page, 'settings?section=budgets');
  await expect(page.getByText(nombre, { exact: true })).toBeVisible();
  const fila = page.getByRole('table', { name: 'Gastos' }).getByRole('row', { name: new RegExp(nombre) });
  await expect(fila).toContainText(/te pasaste por \$\s*1(?![\d.,])/i);
  await expect(fila.getByRole('progressbar')).toBeVisible();

  await ir(page, 'dashboard?vista=resumen');
  const bloque = page.locator('fin-inicio-presupuestos').getByRole('listitem').filter({ hasText: nombre });
  await expect(bloque).toContainText(/te pasaste por \$\s*1(?![\d.,])/i);
  await expect(bloque.getByRole('progressbar')).toBeVisible();

  await ir(page, 'notifications');
  await expect(page.getByText('Límite de categoría superado', { exact: true }).first()).toBeVisible();
  await api.exigir('PUT', `/api/v1/notifications/${avisos[0].id}/read`, { isRead: true });

  await api.exigir('POST', `/api/v1/movements/${exceso.id}/reversal`, { date: hoy() });
  expect(await obtenerUso()).toMatchObject({ usage: { amount: '1000' }, status: 'aviso' });
  await mover(1, 'recruce');
  await api.exigir('PUT', ruta, limite);
  avisos = await leerAvisos();
  expect(avisos).toHaveLength(1);
  expect(avisos[0].readAt).toBeTruthy();
});
