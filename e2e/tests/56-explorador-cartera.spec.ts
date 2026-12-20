import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

test('Explorador muestra cartera real por fecha y sin sumar monedas', async ({ page }) => {
  const hoy = new Date();
  const mesAnterior = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  const fecha = (dia: number) => mesAnterior + '-' + String(dia).padStart(2, '0');
  const asiento = (id: string, type: number, dia: number, amount: string, currency = 'COP') => ({
    id,
    type,
    date: fecha(dia),
    principalDelta: { amount, currency },
  });
  const cartera = [
    {
      id: 'ob-cop',
      counterparty: { id: 'demo', name: 'Persona demo' },
      direction: 1,
      currency: 'COP',
      openedOn: fecha(1),
      status: 1,
      totalOutstanding: { amount: '9000', currency: 'COP' },
      interestPolicies: [],
      entries: [asiento('a', 1, 1, '1000'), asiento('p', 4, 3, '-100'), asiento('q', 4, 13, '-200')],
    },
    {
      id: 'ob-usd',
      counterparty: { id: 'demo', name: 'Persona demo' },
      direction: 1,
      currency: 'USD',
      openedOn: fecha(1),
      status: 1,
      totalOutstanding: { amount: '100', currency: 'USD' },
      interestPolicies: [],
      entries: [asiento('b', 1, 1, '100', 'USD')],
    },
  ];
  await page.route('**/api/v1/obligations', (route) => route.fulfill({ json: cartera }));
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'reports');
  await page.getByRole('tab', { name: 'Explorador' }).click();
  const seccion = page.locator('[data-slot="explorador-cartera"]');
  await seccion.getByRole('button', { name: 'Cartera histórica por persona' }).click();
  const persona = seccion.getByRole('row', { name: /Persona demo/ });
  await expect(persona).toHaveCount(1);
  await expect(persona).toContainText('700');
  await expect(persona).toContainText('10 días');
  await expect(persona).not.toContainText('9000');
  await seccion.getByRole('combobox', { name: /^Persona/ }).click();
  await page.getByRole('option', { name: 'Persona demo', exact: true }).click();
  await expect(
    seccion.getByRole('table', { name: 'Historial de abonos y reversos' }).getByText(fecha(3)),
  ).toBeVisible();
  await seccion.getByRole('combobox', { name: 'Moneda' }).click();
  await page.getByRole('option', { name: 'USD', exact: true }).click();
  await expect(persona).toContainText('100');
  await expect(persona).not.toContainText('700');
  await expect(seccion.getByRole('button', { name: 'Cartera histórica por persona' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
});
