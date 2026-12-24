import { expect, test } from '../support/fixtures';
import { apiUrl } from '../support/entorno';
import { ir } from '../support/ui';

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
]) {
  test(`Preferencias Escritorio ${viewport.width} usa la vista completa de Ultrawide`, async ({ page }) => {
    test.skip(
      !/^finanzas_e2e_preferencias_escritorio_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
        new URL(apiUrl).hostname !== 'localhost',
      'Solo datos ficticios en base de prueba local',
    );
    await page.setViewportSize(viewport);
    await ir(page, 'settings?section=appearance');
    const vista = page.locator('[data-slot=preferencias-escritorio]');
    const detalle = vista.locator('[data-slot=seccion-abierta]');
    const ajustes = vista.locator('[data-slot=ajuste-de-apariencia]');
    const estudio = page.locator('fin-theme-studio');
    await expect(ajustes.getByRole('combobox')).toHaveCount(2);
    const verificarAncho = async (contenido: typeof detalle) => {
      await expect(contenido).toBeVisible();
      const ancho = await detalle.evaluate((el) => el.clientWidth);
      const efectivo = await contenido.evaluate((el) => el.getBoundingClientRect().width);
      expect(efectivo).toBeGreaterThan(ancho * 0.9);
      expect(await detalle.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    };
    await expect(vista.locator('fin-theme-preview')).toBeVisible();
    await ajustes.getByRole('button', { name: /Crear mi tema/ }).click();
    await expect(estudio.locator('input[name=themeName]')).toBeVisible();
    await expect(estudio.locator('[data-slot=estudio-presets] button')).toHaveCount(6);
    await expect(estudio.locator('input[type=color]')).toHaveCount(6);
    const nombre = estudio.locator('input[name=themeName]');
    await nombre.fill('Tema escritorio sin guardar');
    await estudio.getByRole('button', { name: /Descartar/i }).click();
    await expect(nombre).not.toHaveValue('Tema escritorio sin guardar');

    await ir(page, 'settings?section=organization');
    await verificarAncho(detalle.locator('[data-slot=seccion-de-miembros]'));
    await ir(page, 'settings?section=categories');
    await verificarAncho(detalle.locator('[data-slot=seccion-de-categorias]'));
    const gastos = detalle.getByRole('region', { name: 'Gastos', exact: true });
    const ingresos = detalle.getByRole('region', { name: 'Ingresos', exact: true });
    await expect(gastos).toBeVisible();
    await expect(ingresos).toBeVisible();
    const [g, i] = await Promise.all([gastos.boundingBox(), ingresos.boundingBox()]);
    expect(g!.x + g!.width).toBeLessThan(i!.x);

    await ir(page, 'settings?section=tutorial');
    const catalogo = detalle.getByTestId('catalogo-de-tutoriales');
    await verificarAncho(catalogo);
    await expect(detalle.getByTestId('abrir-centro-de-tutoriales')).toHaveCount(0);
    await expect(detalle.getByTestId('ver-tutorial')).toBeVisible();
    await expect(catalogo.getByTestId('lista-amplia-de-tutoriales')).toBeVisible();
    await expect(catalogo.getByTestId('detalle-amplio-de-tutorial')).toBeVisible();
  });
}
