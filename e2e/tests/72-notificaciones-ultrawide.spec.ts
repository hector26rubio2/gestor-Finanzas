import { apiUrl } from '../support/entorno';
import { expect, test, type Page } from '../support/fixtures';
import { generarNotificacionDeRoles } from '../support/notificaciones';
import { ir } from '../support/ui';

type Aviso = { id: string; readAt: string | null };
const api = '/api/v1/notifications';

async function avisos(page: Page): Promise<Aviso[]> {
  const respuesta = await page.request.get(apiUrl + api);
  expect(respuesta.ok()).toBe(true);
  return respuesta.json();
}

for (const ancho of [1280, 1920, 2560, 3440]) {
  test(`Notificaciones ${ancho}: bandeja, foco y persistencia`, async ({ page, vigilancia }, testInfo) => {
    await page.setViewportSize({ width: ancho, height: ancho === 1280 ? 720 : 1080 });
    await generarNotificacionDeRoles(page);
    const aviso = (await avisos(page)).find((n) => n.readAt === null);
    expect(aviso).toBeDefined();

    await page.goto('/dashboard');
    await page.getByRole('link', { name: 'Notificaciones' }).first().click();
    await expect(page).toHaveURL(/\/notifications/);
    const panel = page.locator(
      ancho < 2560 ? '[data-slot=notificaciones-escritorio]' : '[data-slot=notificaciones-ultra]',
    );
    const detalle = panel.locator('[data-slot="lectura-persistente"]');
    if (ancho < 2560) await expect(panel.locator('[data-slot="barra-de-avisos"]')).toBeVisible();
    else await expect(panel.locator('[data-slot="categorias-laterales"]')).toBeVisible();
    await expect(panel.locator('[data-slot="bandeja-de-avisos"]')).toBeVisible();
    await expect(detalle).toBeVisible();
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    const marcar = detalle.getByRole('button', { name: /^Marcar como leída:/ });
    await expect(marcar).toBeVisible();
    await panel.screenshot({ path: testInfo.outputPath(`bandeja-${ancho}.png`) });

    if (ancho === 1280 || ancho === 2560) {
      const ruta = `${apiUrl}${api}/${aviso!.id}/read`;
      await page.route(
        ruta,
        (intercepcion) =>
          intercepcion.fulfill({ status: 422, json: { title: 'Aviso de prueba temporalmente no disponible' } }),
        { times: 1 },
      );
      const errorEsperado = page.waitForResponse((r) => r.url() === ruta && r.status() === 422);
      await marcar.focus();
      await page.keyboard.press('Enter');
      await errorEsperado;
      await expect(marcar).toBeEnabled();
      await expect(marcar).toBeFocused();
      expect((await avisos(page)).find((n) => n.id === aviso!.id)?.readAt).toBeNull();
      vigilancia.aceptarErroresEsperados();
    }

    const cambio = page.waitForResponse((r) => r.url().endsWith(`${api}/${aviso!.id}/read`) && r.ok());
    await marcar.focus();
    await page.keyboard.press('Enter');
    await cambio;
    await expect.poll(async () => (await avisos(page)).find((n) => n.id === aviso!.id)?.readAt).not.toBeNull();
    await expect.poll(() => panel.evaluate((el) => el.contains(document.activeElement))).toBe(true);

    await page.reload();
    await expect(panel).toBeVisible();
    const consulta = await avisos(page);
    const cantidadSinLeer = consulta.filter((n) => n.readAt === null).length;
    const filtro =
      ancho < 2560
        ? panel.locator('[data-slot="barra-de-avisos"]').getByRole('tab', { selected: true })
        : panel.locator('[data-slot="opcion-de-estado"][aria-checked="true"]');
    await expect(filtro).toContainText(String(cantidadSinLeer));
    if (ancho === 1280) {
      for (const ruta of ['settings', 'admin']) {
        await ir(page, ruta);
        await expect(page.locator('[data-tour=notificaciones]')).toHaveAccessibleName(
          cantidadSinLeer ? `Notificaciones, ${cantidadSinLeer} sin leer` : 'Notificaciones',
        );
      }
    }
  });
}
