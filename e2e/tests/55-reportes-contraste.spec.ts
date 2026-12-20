import { readFileSync } from 'node:fs';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

const axeFuente = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const raiz = '[data-slot="panel-lateral-reportes"]';

test('Reportes Ultrawide: contraste de Flujo, Presupuesto histórico y Comparación en claro y oscuro', async ({
  page,
}) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'reports?meses=1&mes=2024-11&comparar=anterior');
  const ultra = page.locator('[data-slot="reportes-ultra"]');
  const opciones = ultra.locator('[data-slot="reportes-control-panel"]');
  await expect(opciones).toBeVisible();
  const revisar = async (tema: string, panel: string) => {
    await page.evaluate((modo) => (document.documentElement.dataset['theme'] = modo), tema);
    await page.waitForTimeout(400); // Espera la transición de paleta, igual que la auditoría general.
    await page.evaluate(axeFuente);
    const resultado = await page.evaluate(async (selector) => {
      const axe = (
        window as unknown as {
          axe: {
            run(
              contexto: string,
              opciones: unknown,
            ): Promise<{ violations: { nodes: { target: string[]; failureSummary?: string }[] }[] }>;
          };
        }
      ).axe;
      const audit = await axe.run(selector, { runOnly: { type: 'rule', values: ['color-contrast'] } });
      return audit.violations.flatMap(({ nodes }) =>
        nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
      );
    }, raiz);
    expect.soft(resultado, panel + ' · ' + tema).toEqual([]);
  };
  await opciones.getByRole('button', { name: 'Flujo y presupuesto' }).click();
  await expect(ultra.getByText(/No hay límites de presupuesto guardados/)).toBeVisible();
  await revisar('light', 'Flujo histórico');
  await revisar('dark', 'Flujo histórico');
  await opciones.getByRole('button', { name: 'Comparar periodos' }).click();
  await expect(ultra.locator('[data-slot="etiquetas-de-comparacion"]')).toBeVisible();
  await revisar('light', 'Comparación');
  await revisar('dark', 'Comparación');
});

test('La rueda sobre Presupuesto mueve el panel hasta la última categoría sin sacar al usuario de Flujo', async ({
  page,
}) => {
  await page.route('**/api/v1/budgets', (route) =>
    route.fulfill({
      json: Array.from({ length: 32 }, (_, i) => ({
        id: 'presupuesto-' + i,
        category: { id: 'categoria-' + i, name: 'Presupuesto ficticio ' + i },
        monthlyLimit: { amount: '250000', currency: 'COP' },
        usage: { usage: { amount: '275000', currency: 'COP' }, usagePercent: '110', status: 'over' },
      })),
    }),
  );
  await page.setViewportSize({ width: 2560, height: 1080 });
  await ir(page, 'reports?meses=1');
  const ultra = page.locator('[data-slot="reportes-ultra"]');
  const flujo = ultra
    .locator('[data-slot="reportes-control-panel"]')
    .getByRole('button', { name: 'Flujo y presupuesto' });
  await flujo.click();
  const presupuesto = ultra.locator('details[aria-labelledby="reports-budgets-title"]');
  const encabezado = presupuesto.locator(':scope > summary');
  const panel = ultra.locator('[data-slot="reportes-contexto"]');
  const ultimo = presupuesto.getByText('Presupuesto ficticio 31', { exact: true });
  await expect(ultimo).toBeAttached();
  await encabezado.press('Enter');
  await expect(presupuesto).not.toHaveAttribute('open', '');
  await encabezado.press('Enter');
  await expect(presupuesto).toHaveAttribute('open', '');
  await presupuesto.getByText('Presupuesto ficticio 0', { exact: true }).hover();
  await page.mouse.wheel(0, 6000);
  await expect(ultimo).toBeInViewport();
  await expect.poll(() => panel.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(flujo).toHaveAttribute('aria-pressed', 'true');
});
