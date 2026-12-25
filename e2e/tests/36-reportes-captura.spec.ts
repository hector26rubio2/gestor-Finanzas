import { readFileSync } from 'node:fs';
import { identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { dialogo, ir } from '../support/ui';
import type { Page } from '../support/fixtures';

const titulo = `E2E captura de reportes ${identificadorDeCorrida}`;

async function dejarUnaImagenColgada(page: Page): Promise<void> {
  const fotoQueNuncaLlega = new URL('/perfil.png', page.url()).href;
  await page.route(fotoQueNuncaLlega, () => undefined);
  await page.evaluate((url) => {
    const imagen = document.createElement('img');
    imagen.src = url;
    imagen.alt = '';
    imagen.width = 1;
    imagen.height = 1;
    document.querySelector('main')!.append(imagen);
  }, fotoQueNuncaLlega);
}

async function avanzar(page: Page): Promise<void> {
  await dialogo(page).getByRole('button', { name: 'Siguiente' }).click();
}

test.describe.configure({ mode: 'serial' });

test.describe('Reportes: captura y descarga', () => {
  test('CAP-01 la gráfica del explorador se descarga como imagen', async ({ page }) => {
    await page.setViewportSize({ width: 2560, height: 1080 });
    await ir(page, 'reports?meses=6');
    await page.getByRole('tab', { name: 'Explorador' }).click();
    const tarjeta = page.locator('[data-tipo-de-grafica]').first();
    await expect(tarjeta.locator('fin-chart canvas').first()).toBeVisible();
    const boton = tarjeta.locator('[data-slot="explorador-descargar-png"]');
    await expect(boton).toBeVisible();
    const [archivo] = await Promise.all([page.waitForEvent('download'), boton.click()]);
    expect(archivo.suggestedFilename()).toMatch(/\.png$/);
    expect(
      readFileSync(await archivo.path())
        .subarray(1, 4)
        .toString(),
    ).toBe('PNG');
  });

  test('CAP-02 con un recurso que nunca llega, el botón vuelve a su estado y la captura se guarda', async ({
    page,
    vigilancia,
  }) => {
    await ir(page, 'reports?meses=6');
    await expect(page.locator('main [data-tour=reportes-kpis]').first()).toBeVisible();
    await dejarUnaImagenColgada(page);
    const perfil = page.locator('[data-slot=profile-trigger]');
    await perfil.click();
    const boton = page.locator('[data-tour="reportar"]:visible');
    await boton.click();
    await expect(perfil).toHaveAttribute('aria-busy', 'true');
    await expect(perfil).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
    const formulario = dialogo(page);
    await expect(formulario).toBeVisible();

    await formulario.getByRole('textbox').fill(titulo);
    await avanzar(page);
    await formulario.locator('textarea[name=description]').fill('La captura debe quedar guardada');
    await avanzar(page);
    await avanzar(page);
    await formulario.getByRole('button', { name: 'Omitir' }).click();
    await expect(formulario.getByRole('img', { name: 'Vista previa de la captura de pantalla' })).toBeVisible();
    const marca = vigilancia.marca();
    await formulario.getByRole('button', { name: 'Enviar reporte' }).click();
    await expect.poll(() => vigilancia.exitosasDesde(marca, /POST .*bug/).length).toBeGreaterThan(0);

    await ir(page, 'admin?tab=errors');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('main').getByText(titulo, { exact: true }).filter({ visible: true }).first().click();
    const imagen = page.getByRole('img', { name: /captura/i }).first();
    await expect.poll(() => imagen.evaluate((nodo) => (nodo as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    const origen = (await imagen.getAttribute('src'))!;
    const guardada = await page.request.get(origen);
    expect(guardada.ok()).toBe(true);
    expect((await guardada.body()).subarray(8, 12).toString()).toBe('WEBP');
  });
});
