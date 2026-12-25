import { identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { iniciarApiComo } from '../support/roles';
import { desplegarCompromisos, ir } from '../support/ui';

const enDias = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10);
const pesos = (amount: string) => ({ amount, currency: 'COP' });

test('CAL-31 Inicio y Movimientos cobran la cuota del mes de la tarjeta, no toda la deuda', async ({ page }) => {
  const api = await iniciarApiComo('superadmin');
  const nombre = `Tarjeta a tres cuotas ${identificadorDeCorrida}`;
  const tarjeta = await api.exigir<{ id: string }>('POST', '/api/v1/cards', {
    name: nombre,
    currency: 'COP',
    creditLimit: pesos('5000000'),
    cycle: { statementDay: Number(enDias(-10).slice(8)), paymentDueDay: Number(enDias(3).slice(8)) },
    terms: {
      purchaseApr: { rate: '0' },
      cashAdvanceApr: { rate: '0' },
      internationalPurchaseApr: { rate: '0' },
      deferredDefaultApr: { rate: '0' },
      minimumPaymentRate: { rate: '0' },
      gracePeriodDays: 20,
    },
    lastFour: '3131',
  });
  const compra = await api.exigir<{ id: string }>('POST', '/api/v1/movements', {
    date: enDias(-15),
    kind: 20,
    effect: 2,
    flow: 2,
    amount: pesos('300000'),
    links: { card: tarjeta.id },
    installments: 3,
    description: nombre,
    idempotencyKey: nombre,
  });

  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await ir(page, 'dashboard');
    const enInicio = page.locator('[data-slot=agenda] li').filter({ hasText: nombre });
    await expect(enInicio).toContainText(/100[.,]000/);
    await expect(enInicio).not.toContainText(/300[.,]000/);

    await ir(page, 'movements');
    await desplegarCompromisos(page);
    const enMovimientos = page.locator('[data-slot=compromiso]').filter({ hasText: nombre });
    await expect(enMovimientos.first()).toContainText(/100[.,]000/);
  } finally {
    await api.exigir('POST', `/api/v1/movements/${compra.id}/reversal`, {
      date: enDias(0),
      reason: 'Fin de la prueba',
    });
  }
});
