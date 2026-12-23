import { expect, test } from '../support/fixtures';
import { apiUrl } from '../support/entorno';
import { hoy } from '../support/tablero';
import { ir } from '../support/ui';

test('Movimientos permite agrupar por día y plegar cada grupo sin cambiar filtros, selección ni paginación', async ({
  page,
  apiComo,
  semilla,
  vigilancia,
}) => {
  test.skip(
    !/^finanzas_e2e_movimientos_dia_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
      !['localhost', '127.0.0.1'].includes(new URL(apiUrl).hostname),
    'Solo con datos ficticios en una base local descartable',
  );
  const periodo = hoy().slice(0, 7);
  const fechaNueva = periodo + '-02';
  const fechaAnterior = periodo + '-01';
  const api = await apiComo('superadmin');
  const texto = 'Grupo diario E2E';
  for (let i = 0; i < 8; i++) {
    await api.exigir('POST', '/api/v1/movements', {
      date: i === 7 ? fechaAnterior : fechaNueva,
      kind: 2,
      effect: 2,
      flow: 2,
      description: texto + ' ' + (i + 1),
      amount: { amount: '1000', currency: 'COP' },
      links: { account: semilla.cuentas.ahorros, category: semilla.catalogos.mercado },
      idempotencyKey: 'e2e-grupo-diario-' + i,
    });
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await ir(page, 'movements?periodo=' + periodo);
  const marcar = vigilancia.marca();
  const boton = page.getByRole('button', { name: 'Agrupar por día' });
  const tabla = page.locator('app-movimientos-escritorio fin-table');
  const buscador = tabla.locator('[data-tour="tabla-busqueda"] input');
  await buscador.fill(texto);
  await buscador.press('Enter');
  await expect(tabla.getByTestId('table-pinned-filter')).toContainText(texto);
  await expect(tabla.locator('table tbody[data-grupo-tabla] tr')).toHaveCount(8);
  await expect(boton).toHaveAttribute('aria-pressed', 'true');
  const grupoNuevo = tabla.locator('[data-grupo-tabla="' + fechaNueva + '"]');
  const grupoAnterior = tabla.locator('[data-grupo-tabla="' + fechaAnterior + '"]');
  const cabeceras = tabla.locator('[data-slot="encabezado-de-grupo"] button');
  await expect(cabeceras).toHaveCount(2);
  await expect(grupoNuevo.locator('tr')).toHaveCount(7);
  await expect(grupoAnterior.locator('tr')).toHaveCount(1);
  const primero = cabeceras.first();
  await expect(primero).toHaveAttribute('aria-controls', (await grupoNuevo.getAttribute('id'))!);
  await primero.press('Space');
  await expect(primero).toHaveAttribute('aria-expanded', 'false');
  await expect(grupoNuevo).toBeHidden();
  await expect(grupoAnterior.locator('tr')).toHaveCount(1);
  await expect(tabla.locator('footer [aria-live=polite]')).toContainText(/1[-–]8 de 8/);
  await primero.press('Enter');
  await expect(grupoNuevo.locator('tr')).toHaveCount(7);

  await page.setViewportSize({ width: 2560, height: 1080 });
  await expect(page.locator('app-movimientos-ultra')).toBeVisible();
  await expect(boton).toHaveAttribute('aria-pressed', 'true');
  await expect(primero).toHaveAttribute('aria-expanded', 'true');
  await tabla.getByRole('combobox', { name: /Filas por página/ }).click();
  await page.getByRole('option', { name: '5', exact: true }).click();
  await expect(grupoNuevo.locator('tr')).toHaveCount(5);
  await expect(cabeceras).toHaveCount(1);
  await expect(tabla.locator('footer [aria-live=polite]')).toContainText(/1[-–]5 de 8/);
  await tabla.getByRole('button', { name: 'Página siguiente' }).click();
  await expect(grupoNuevo.locator('tr')).toHaveCount(2);
  await expect(grupoAnterior.locator('tr')).toHaveCount(1);
  await expect(tabla.locator('footer [aria-live=polite]')).toContainText(/6[-–]8 de 8/);
  await grupoAnterior.locator('tr').first().click();
  const inspector = page.locator('[data-superficie="inspector"]');
  await expect(inspector).toBeVisible();
  await inspector.getByRole('button', { name: 'Cerrar panel', exact: true }).click();
  await boton.click();
  await expect(cabeceras).toHaveCount(0);
  await expect(tabla.locator('table tbody tr')).toHaveCount(3);
  expect(vigilancia.escriturasDesde(marcar)).toEqual([]);

  await page.setViewportSize({ width: 1050, height: 875 });
  await ir(page, 'movements?periodo=' + periodo);
  const tablet = page.locator('app-movimientos-tableta');
  await expect(tablet).toBeVisible();
  const buscarEnTablet = tablet.getByRole('search').locator('input');
  await buscarEnTablet.fill(texto);
  const gruposTablet = tablet.locator('[data-slot="encabezado-de-grupo"]');
  await expect(gruposTablet).toHaveCount(2);
  const disparador = gruposTablet.first().getByRole('button');
  await expect(disparador).toHaveAttribute('aria-expanded', 'true');
  await disparador.press('Enter');
  await expect(disparador).toHaveAttribute('aria-expanded', 'false');
  const cuerpo = await disparador.getAttribute('aria-controls');
  await expect(tablet.locator('[id="' + cuerpo + '"]')).toBeHidden();
  await expect(tablet.getByRole('button', { name: new RegExp(texto + ' 8') })).toBeVisible();
  const plegadoTotal = tablet.getByRole('button', { name: 'Colapsar todos los días', exact: true });
  await plegadoTotal.click();
  await expect(tablet.locator('[data-slot=abrir-fila-movimiento-tableta]')).toHaveCount(0);
  await tablet.getByRole('button', { name: 'Expandir todos los días', exact: true }).click();
  await expect(tablet.locator('time[datetime="' + fechaAnterior + '"]').first()).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  const movil = page.locator('app-movimientos-movil');
  await expect(movil).toBeVisible();
  await expect(movil.getByRole('button', { name: 'Agrupar por día' })).toHaveCount(0);
  await expect(movil.locator('[data-slot="grupo-de-dia"]').first()).toBeVisible();
});
