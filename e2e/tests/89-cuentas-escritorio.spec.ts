import { expect, test } from '../support/fixtures';
import { apiUrl } from '../support/entorno';
import { hoy } from '../support/tablero';
import { nombres } from '../support/semilla';
import { elegir, ir } from '../support/ui';

test('Cuentas Escritorio adapta el carrusel y abre la misma ficha lateral que Ultrawide', async ({
  page,
  apiComo,
  semilla,
}, info) => {
  test.skip(
    !/^finanzas_e2e_cuentas_escritorio_\d+$/.test(process.env.E2E_DB_NAME ?? '') ||
      new URL(apiUrl).hostname !== 'localhost',
    'Usa solo datos ficticios en base local aislada',
  );
  const api = await apiComo('superadmin');
  type Tipo = { kind: number; allowedEffects?: number[]; allowedFlows?: number[] };
  const catalogo = await api.exigir<Tipo[] | { items: Tipo[] }>('GET', '/api/v1/movement-kinds');
  const compra = (Array.isArray(catalogo) ? catalogo : catalogo.items).find((e) => e.kind === 20);
  await api.exigir('POST', '/api/v1/movements', {
    date: hoy(),
    kind: 20,
    effect: compra?.allowedEffects?.[0] ?? 0,
    flow: compra?.allowedFlows?.[0] ?? 0,
    amount: { amount: '1400000', currency: 'COP' },
    links: { card: semilla.tarjeta, category: semilla.catalogos.mercado },
    description: 'Compra ficticia para probar la proporción de crédito',
    idempotencyKey: 'e2e-cuentas-escritorio-barra',
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height, porVista] of [
    [1280, 720, 1],
    [1920, 1080, 2],
    [2560, 1080, 2],
  ]) {
    await page.setViewportSize({ width, height });
    await ir(page, 'accounts');
    const escritorio = page.locator(width < 2560 ? '[data-slot=cuentas-escritorio]' : '[data-slot=cuentas-ultra]');
    const selector = escritorio.locator('fin-selector-de-cuentas');
    const pista = selector.locator('[data-slot=carrusel-pista]');
    await expect(pista).toBeVisible();
    await expect(pista).toHaveCSS('--fin-por-vista', String(porVista));
    const buscar = selector.getByPlaceholder('Nombre o terminación');
    await buscar.fill(nombres.tarjeta);
    await page.getByRole('option', { name: new RegExp(nombres.tarjeta, 'i') }).click();
    const tarjeta = selector.locator('fin-cuenta-tarjeta').filter({ hasText: nombres.tarjeta });
    await expect(tarjeta.locator('[data-slot=seleccionar-tarjeta]')).toHaveAttribute('aria-pressed', 'true');
    const detalle = escritorio.locator('[data-slot=zona-detalle]');
    await expect(detalle).toHaveAttribute('aria-label', nombres.tarjeta);
    await expect(detalle.locator('[data-slot=grafica-de-saldo]')).toBeVisible();
    await expect(detalle.locator('[data-slot=titulo-de-movimientos]')).toBeVisible();
    if (width < 2560) {
      const [izq, der] = await Promise.all([selector.boundingBox(), detalle.boundingBox()]);
      expect(izq!.x + izq!.width).toBeLessThan(der!.x);
      for (const slot of ['deuda-en-tarjeta', 'disponible-en-tarjeta']) {
        const importe = tarjeta.locator(`[data-slot=${slot}]`);
        await expect(importe).not.toContainText(/[A-Z]{3}/);
        expect(await importe.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      }
      const barra = tarjeta.locator('[data-slot=uso-de-credito]');
      const boton = tarjeta.locator('[data-slot=ver-detalle-en-tarjeta]');
      await expect(barra).toBeInViewport();
      const [b, v] = await Promise.all([barra.boundingBox(), boton.boundingBox()]);
      expect(b!.x + b!.width).toBeLessThan(v!.x);
      expect(b!.y + b!.height).toBeLessThanOrEqual(v!.y + v!.height + 1);
      const alturas = await selector
        .locator('fin-cuenta-tarjeta')
        .evaluateAll((nodos) => nodos.map((n) => Math.round(n.getBoundingClientRect().height)));
      expect(new Set(alturas).size).toBe(1);
      const proporcion = await barra.evaluate((nodo) => nodo.querySelector('i')!.style.width);
      expect(Number.parseFloat(proporcion)).toBeGreaterThan(0);
      expect(Number.parseFloat(proporcion)).toBeLessThanOrEqual(100);
      const relleno = (await barra.locator('i').boundingBox())!;
      expect(Math.abs((100 * relleno.width) / b!.width - Number.parseFloat(proporcion))).toBeLessThanOrEqual(1);
      expect(await escritorio.locator('[data-slot=indicadores] fin-indicador[data-compacto]').count()).toBe(4);
      const desborde = (nodo: HTMLElement | SVGElement) =>
        Math.max(nodo.scrollWidth - nodo.clientWidth, nodo.scrollHeight - nodo.clientHeight);
      expect(await escritorio.evaluate(desborde)).toBeLessThanOrEqual(1);
      expect(await detalle.evaluate(desborde)).toBeLessThanOrEqual(1);
      await expect(
        detalle.locator('[data-slot=tabla-de-movimientos-cuenta] [data-slot=movimientos-de-cuenta-filas]'),
      ).toBeVisible();
      const generales = escritorio.locator('[data-slot=graficas]');
      await generales.getByRole('tab').nth(1).click();
      await expect(generales.locator('[data-slot=grafica-de-flujo]')).toBeVisible();
      await generales.getByRole('tab').first().click();
      await expect(generales.locator('[data-slot=grafica-de-saldos]')).toBeVisible();
      await info.attach(`Cuentas Escritorio ${width}`, {
        body: await escritorio.screenshot({ animations: 'disabled' }),
        contentType: 'image/png',
      });
    }
    await tarjeta.locator('[data-slot=ver-detalle-en-tarjeta]').click();
    const panel = page.locator('[data-superficie=inspector]');
    await expect(panel.locator('[data-slot=inspector-cuenta-ultra]')).toBeVisible();
    await panel.getByRole('button', { name: 'Cerrar panel', exact: true }).click();
    await expect(panel).toBeHidden();
    if (width === 1280) {
      await elegir(selector, 'Tipo de cuenta', /^ahorros$/i);
      await expect(selector.locator('fin-cuenta-tarjeta')).toHaveCount(1);
      await expect(selector.locator('[data-slot=carrusel-controles]')).toHaveCount(0);
    }
  }
});
