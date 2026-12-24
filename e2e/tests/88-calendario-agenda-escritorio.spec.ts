import { expect, test } from '../support/fixtures';
import { apiUrl } from '../support/entorno';
import { hoy } from '../support/tablero';
import { ir } from '../support/ui';

test('Calendario Escritorio pliega Pendientes y Próximos sin mover la cuadrícula', async ({
  page,
  apiComo,
  semilla,
}) => {
  test.skip(
    !/^finanzas_e2e_calendario_escritorio_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
      new URL(apiUrl).hostname !== 'localhost',
    'Usa solo datos de prueba en base aislada',
  );
  const api = await apiComo('superadmin');
  const dia = 86400000;
  const base = new Date(hoy() + 'T12:00:00Z').getTime();
  for (const dias of [-1, 1]) {
    const fecha = new Date(base + dia * dias).toISOString().slice(0, 10);
    await api.exigir('POST', '/api/v1/recurrences', {
      name: 'Agenda plegable ' + (dias < 0 ? 'pendiente' : 'próxima'),
      movementTemplate: 2,
      amount: { amount: '23000', currency: 'COP' },
      target: { account: semilla.cuentas.ahorros },
      schedule: { frequency: 1, interval: 1, start: fecha, end: null, dayOfMonth: null, dayOfWeek: null },
    });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ir(page, 'calendar?vista=month');
  const escritorio = page.locator('[data-slot=calendario-escritorio]');
  const cuerpo = escritorio.locator('[data-slot=cuerpo-del-calendario]');
  const mes = cuerpo.locator('[data-slot=calendar-day]');
  await expect(mes.first()).toBeVisible();
  const celdas = await mes.count();
  expect([35, 42]).toContain(celdas);
  const ancho = (await cuerpo.boundingBox())!.width;
  for (const nombre of ['pendientes', 'proximos']) {
    const id = 'calendario-' + nombre + '-contenido';
    const boton = escritorio.locator(`button[aria-controls="${id}"]`);
    const contenido = escritorio.locator('#' + id);
    await expect(boton).toHaveAttribute('aria-expanded', 'true');
    await expect(contenido.locator('[data-slot=agenda-item]').first()).toBeVisible();
    await boton.focus();
    await boton.press('Enter');
    await expect(boton).toHaveAttribute('aria-expanded', 'false');
    await expect(contenido).toBeHidden();
    await expect(mes).toHaveCount(celdas);
    expect(Math.abs((await cuerpo.boundingBox())!.width - ancho)).toBeLessThanOrEqual(1);
    await boton.press('Enter');
    await expect(boton).toHaveAttribute('aria-expanded', 'true');
    await expect(contenido.locator('[data-slot=agenda-item]').first()).toBeVisible();
  }
});
