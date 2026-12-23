import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Inicio Tableta ' + width + '×' + height, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test('carruseles por puntos, días plegables y panel de movimiento acotado', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await ir(page, 'dashboard?vista=resumen');
      const raiz = page.locator('fin-inicio-tableta');
      await expect(raiz).toBeVisible();
      const lateral = raiz.locator('[data-slot=carrusel-lateral-tableta]');
      const gastos = raiz.locator('[data-slot=carrusel-gastos-tableta]');
      await expect(gastos).toHaveAttribute('data-superficie-integrada', 'true');
      await expect(gastos.locator('[data-slot=carrusel-punto]')).toHaveCount(3);
      await expect(gastos.locator('[data-slot=carrusel-siguiente]')).toHaveCount(0);
      await expect(lateral.locator('[data-visual=agenda]')).toBeAttached();
      await lateral.getByRole('button', { name: /Ir a Hoy y próximos días/ }).tap();
      await expect(lateral.locator('[data-visual=agenda]')).toBeVisible();
      const titulo = lateral.locator('[data-slot=carrusel-plegar-activo]');
      if (width === 768) {
        await expect(titulo).toHaveAccessibleName('Hoy y próximos días');
        await expect(titulo).toHaveAttribute('aria-expanded', 'true');
        await titulo.tap();
        await expect(titulo).toHaveAttribute('aria-expanded', 'false');
        await expect(lateral.locator('[data-visual=agenda]')).toBeHidden();
        await lateral.getByRole('button', { name: /Ir a Quién me debe/ }).tap();
        await expect(titulo).toHaveAccessibleName('Quién me debe');
        await expect(titulo).toHaveAttribute('aria-expanded', 'false');
        await expect(lateral.locator('[data-visual=deudores]')).toBeHidden();
        await titulo.tap();
        await expect(lateral.locator('[data-visual=deudores]')).toBeVisible();
        await lateral.getByRole('button', { name: /Ir a Hoy y próximos días/ }).tap();
        await expect(titulo).toHaveAttribute('aria-expanded', 'true');
        await expect(lateral.locator('[data-visual=agenda]')).toBeVisible();
      } else {
        await expect(titulo).toHaveCount(0);
      }
      await gastos.getByRole('button', { name: /Evolución del gasto/ }).tap();
      await expect(gastos.locator('[data-visual=tendencia]')).toBeVisible();
      await gastos.getByRole('button', { name: /Gastos? por categoría/ }).tap();
      await expect(gastos.locator('[data-visual=categorias]')).toBeVisible();
      const alturasDePuntos: number[] = [];
      for (const [nombre, visual] of [
        [/Gasto por semana/, 'flujo'],
        [/Evolución del gasto/, 'tendencia'],
        [/Gastos? por categoría/, 'categorias'],
      ] as const) {
        await gastos.getByRole('button', { name: nombre }).tap();
        const tarjeta = gastos.locator('[data-visual=' + visual + ']');
        await expect(tarjeta).toBeVisible();
        if (visual !== 'categorias') {
          await expect(gastos.locator('fin-chart-card')).toHaveCount(0); // sin tarjeta interior
          await expect
            .poll(() =>
              gastos.locator('[data-slot=carrusel-pista]').evaluate((el) => el.scrollHeight - el.clientHeight),
            )
            .toBeLessThanOrEqual(1);
        }
        const pista = (await gastos.locator('[data-slot=carrusel-pista]').boundingBox())!;
        const puntos = (await gastos.locator('[data-slot=puntos-tableta]').boundingBox())!;
        expect(puntos.y - pista.y - pista.height).toBeLessThanOrEqual(2);
        expect(puntos.height).toBeLessThanOrEqual(26);
        const tarjetaCarrusel = (await gastos.boundingBox())!;
        alturasDePuntos.push(puntos.y - tarjetaCarrusel.y);
        expect(Math.abs(puntos.y + puntos.height - tarjetaCarrusel.y - tarjetaCarrusel.height)).toBeLessThanOrEqual(2);
        if (visual === 'categorias') {
          const diagrama = (await gastos.locator('[data-slot=categorias-diagrama-tableta]').boundingBox())!;
          const lista = (await gastos.locator('[data-slot=categorias-lista-tableta]').boundingBox())!;
          expect(diagrama.x + diagrama.width).toBeLessThanOrEqual(lista.x + 1);
          expect(Math.abs(diagrama.y - lista.y)).toBeLessThanOrEqual(2);
          await expect(gastos.locator('[data-slot=categorias-lista-tableta]')).toHaveCSS('overflow-y', 'auto');
        }
        const estiloPunto = await gastos
          .locator('[data-slot=carrusel-punto]')
          .first()
          .evaluate((el) => ({ borde: getComputedStyle(el).borderTopWidth, sombra: getComputedStyle(el).boxShadow }));
        expect(estiloPunto).toEqual({ borde: '0px', sombra: 'none' });
      }

      expect(Math.max(...alturasDePuntos) - Math.min(...alturasDePuntos)).toBeLessThanOrEqual(2);
      if (width === 768) {
        const cabecera = raiz.locator('[data-slot=cabecera-saldo-tableta]');
        const titulo = (await cabecera.getByRole('heading').boundingBox())!;
        const saldo = (await cabecera.locator('[data-slot=saldo-tableta]').boundingBox())!;
        expect(titulo.x + titulo.width).toBeLessThanOrEqual(saldo.x + 1);
        expect(titulo.y).toBeGreaterThanOrEqual(saldo.y - 1);
        expect(titulo.y + titulo.height).toBeLessThanOrEqual(saldo.y + saldo.height + 1);
        const kpiBox = (await raiz
          .locator('[data-slot=indicadores-y-presupuesto-tableta] [data-visual=indicadores]')
          .boundingBox())!;
        const presupuesto = (await raiz
          .locator('[data-slot=indicadores-y-presupuesto-tableta] [data-visual=presupuestos]')
          .boundingBox())!;
        expect(presupuesto.x).toBeGreaterThan(kpiBox.x + kpiBox.width - 1);
        expect(Math.abs(kpiBox.y - presupuesto.y)).toBeLessThan(2);
      } else {
        const saldo = (await raiz.locator('[data-slot=saldo-tableta]').boundingBox())!;
        expect(saldo.height).toBeLessThan(70);
        const cajaGastos = (await gastos.boundingBox())!;
        const cajaLateral = (await lateral.boundingBox())!;
        const tabla = (await raiz.locator('[data-slot=tabla-de-recientes]').boundingBox())!;
        expect(tabla.y).toBeGreaterThan(cajaGastos.y + cajaGastos.height - 1);
        expect(Math.abs(cajaLateral.y + cajaLateral.height - cajaGastos.y - cajaGastos.height)).toBeLessThan(3);
      }

      if (width === 768) {
        const seccion = raiz.locator('[data-slot=plegar-recientes-tableta]');
        await expect(seccion).toHaveAccessibleName('Movimientos recientes');
        await expect(seccion).toHaveAttribute('aria-expanded', 'false');
        await expect(raiz.locator('[data-slot=plegar-todos-dias-tableta]')).toHaveCount(0);
        await expect(raiz.locator('[data-slot=tabla-de-recientes]')).toHaveCount(0);
        await seccion.tap();
        await expect(seccion).toHaveAttribute('aria-expanded', 'true');
      }
      const plegarTodos = raiz.locator('[data-slot=plegar-todos-dias-tableta]');
      const cabecerasDia = raiz.locator('[data-slot=plegar-dia-tableta]');
      const numeroDias = await cabecerasDia.count();
      expect(numeroDias).toBeGreaterThan(0);
      await expect(plegarTodos).toHaveAccessibleName('Plegar todos los días');
      await plegarTodos.tap();
      await expect(cabecerasDia.and(raiz.locator('[aria-expanded=false]'))).toHaveCount(numeroDias);
      await expect(raiz.locator('[data-slot=fila-de-reciente]')).toHaveCount(0);
      await expect(plegarTodos).toHaveAccessibleName('Desplegar todos los días');
      await plegarTodos.tap();
      await expect(cabecerasDia.and(raiz.locator('[aria-expanded=true]'))).toHaveCount(numeroDias);
      const grupo = raiz.locator('[data-slot=grupo-recientes-tableta]').first();
      const plegar = grupo.locator('[data-slot=plegar-dia-tableta]');
      await expect(plegar).toHaveAttribute('aria-expanded', 'true');
      await plegar.tap();
      await expect(plegar).toHaveAttribute('aria-expanded', 'false');
      await expect(grupo.locator('[data-slot=fila-de-reciente]')).toHaveCount(0);
      await plegar.tap();
      await grupo.locator('[data-slot=fila-de-reciente] button').first().tap();
      const panel = page.locator('[data-superficie=inspector]');
      await expect(panel).toBeVisible();
      await expect
        .poll(async () => {
          const caja = (await panel.boundingBox())!;
          return (
            caja.x >= -1 &&
            caja.y >= -1 &&
            caja.x + caja.width <= width + 1 &&
            caja.y + caja.height <= height + 1 &&
            caja.width <= Math.min(460, width * 0.58)
          );
        })
        .toBe(true);
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
        .toBeLessThanOrEqual(1);
    });

    test('gira cada seis segundos, sin Play, y se detiene mientras se sostiene', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.clock.install();
      await ir(page, 'dashboard?vista=resumen');
      const gastos = page.locator('[data-slot=carrusel-gastos-tableta]');
      const pista = gastos.locator('[data-slot=carrusel-pista]');
      const activo = () => gastos.locator('[data-slot=carrusel-punto][aria-current=true]').getAttribute('aria-label');
      await expect(gastos.locator('[data-slot=carrusel-punto]')).toHaveCount(3);
      await expect(gastos.getByRole('button', { name: /Pausar|Continuar|Reanudar/ })).toHaveCount(0);
      const antes = await activo();
      await page.clock.fastForward(6200);
      await expect.poll(activo).not.toBe(antes);
      await pista.dispatchEvent('pointerdown', { pointerType: 'touch' });
      const durante = await activo();
      await page.clock.fastForward(6500);
      expect(await activo()).toBe(durante);
      await pista.dispatchEvent('pointerup', { pointerType: 'touch', bubbles: true });
      await page.clock.fastForward(6200);
      await expect.poll(activo).not.toBe(durante);
      if (width === 1024) {
        const previo = await activo();
        await pista.evaluate((elemento) => {
          const origen = new Touch({ identifier: 1, target: elemento, clientX: 50, clientY: 140 });
          const fin = new Touch({ identifier: 1, target: elemento, clientX: 50, clientY: 60 });
          elemento.dispatchEvent(new TouchEvent('touchstart', { touches: [origen], bubbles: true }));
          elemento.dispatchEvent(new TouchEvent('touchend', { changedTouches: [fin], bubbles: true }));
        });
        await expect.poll(activo).not.toBe(previo);
      }
    });

    test('muestra presupuestos ficticios con datos y ocupa el panel', async ({ page, apiComo, semilla }, info) => {
      test.skip(
        !process.env.E2E_DB_NAME?.startsWith('finanzas_e2e_inicio_tableta_'),
        'Datos de muestra solo en una base de prueba exclusiva',
      );
      const api = await apiComo('superadmin');
      const ejemplos = [
        ['mercado', '1234567'],
        ['servicios', '654321'],
        ['restaurantes', '345678'],
      ] as const;
      for (const [categoria, amount] of ejemplos) {
        await api.exigir('PUT', '/api/v1/budgets/' + encodeURIComponent(semilla.catalogos[categoria]), {
          monthlyLimit: { amount, currency: 'COP' },
        });
      }
      for (const [name, amount] of [
        ['Transporte ficticio', '456789'],
        ['Vivienda ficticia', '234567'],
      ] as const) {
        const datos = await api.exigir<{ id: string; name: string }[] | { items: { id: string; name: string }[] }>(
          'GET',
          '/api/v1/categories',
        );
        const filas = Array.isArray(datos) ? datos : datos.items;
        const category =
          filas.find((x) => x.name === name) ??
          (await api.exigir<{ id: string }>('POST', '/api/v1/categories', {
            name,
            type: 2,
            color: '#ea580c',
            icon: 'cart',
          }));
        await api.exigir('PUT', '/api/v1/budgets/' + encodeURIComponent(category.id), {
          monthlyLimit: { amount, currency: 'COP' },
        });
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await ir(page, 'dashboard?vista=resumen');
      if (width === 1024) {
        await page
          .locator('[data-slot=carrusel-lateral-tableta]')
          .getByRole('button', { name: /Presupuestos del mes/ })
          .tap();
      }
      const budget = page.locator('fin-inicio-tableta [data-slot=presupuestos-tableta]');
      await expect(budget.getByRole('heading', { name: 'Presupuestos del mes' })).toBeVisible();
      if (width === 1024) {
        const panel = page.locator('[data-slot=carrusel-lateral-tableta] [data-slot=carrusel-pista]');
        const area = (await panel.boundingBox())!;
        const tarjeta = (await budget.boundingBox())!;
        expect(Math.abs(area.y - tarjeta.y)).toBeLessThanOrEqual(2);
      }
      await expect(
        budget
          .getByRole('listitem')
          .filter({ hasText: /Mercado|Servicios|Restaurantes/ })
          .first(),
      ).toBeVisible();
      const administrar = budget.getByRole('link', { name: 'Administrar' });
      const titulo = budget.getByRole('heading', { name: 'Presupuestos del mes' });
      const tituloCaja = (await titulo.boundingBox())!;
      const enlaceCaja = (await administrar.locator('[data-slot=administrar-presupuesto-visual]').boundingBox())!;
      expect(tituloCaja.x + tituloCaja.width).toBeLessThanOrEqual(enlaceCaja.x + 1);
      expect(Math.abs(tituloCaja.y - enlaceCaja.y)).toBeLessThan(20);
      expect(enlaceCaja.height).toBeLessThanOrEqual(34);
      expect((await administrar.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const lista = budget.locator('[data-slot=lista-presupuesto-tableta]');
      expect(await lista.evaluate((el) => getComputedStyle(el).scrollbarWidth)).toBe(
        await page.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth),
      );
      const seccion = budget.locator('section');
      const antes = (await seccion.boundingBox())!.height;
      const kpis = page.locator('[data-slot=indicadores-y-presupuesto-tableta] [data-slot=indicadores-tableta]');
      await expect(budget.locator('[data-slot=ampliar-presupuesto-tableta]')).toHaveCount(0);
      const alturaKpi = width === 768 ? (await kpis.boundingBox())!.height : null;
      await expect(lista.getByRole('listitem')).toHaveCount(5);
      await expect.poll(() => lista.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(20);
      await lista.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
      });
      await expect.poll(() => lista.evaluate((el) => el.scrollTop)).toBeGreaterThan(20);
      await expect(lista.getByRole('listitem').last()).toBeInViewport();
      expect((await seccion.boundingBox())!.height).toBeCloseTo(antes, 0);
      if (alturaKpi !== null) expect((await kpis.boundingBox())!.height).toBeCloseTo(alturaKpi, 0);
      await expect.poll(() => seccion.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
      if (width === 1024)
        await expect
          .poll(() =>
            page
              .locator('[data-slot=carrusel-lateral-tableta] [data-slot=carrusel-pista]')
              .evaluate((el) => el.scrollHeight - el.clientHeight),
          )
          .toBeLessThanOrEqual(1);
      await budget.scrollIntoViewIfNeeded();
      await page.screenshot({ path: info.outputPath('presupuesto-tableta-' + width + '.png'), animations: 'disabled' });
    });

    test('la etiqueta Estadística se lee completa antes y después de seleccionarla', async ({ page }) => {
      await ir(page, 'dashboard?vista=resumen');
      const selector = page.locator('fin-inicio-tableta [data-tour=dashboard-vista]');
      const etiqueta = selector.getByText('Estadística', { exact: true });
      const completa = () =>
        etiqueta.evaluate((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const texto = range.getBoundingClientRect();
          const boton = (el.closest('button,[role=tab],[role=radio]') ?? el).getBoundingClientRect();
          return (
            texto.width > 0 &&
            texto.left >= boton.left - 1 &&
            texto.right <= boton.right + 1 &&
            texto.right <= innerWidth + 1 &&
            (el.clientWidth === 0 || el.scrollWidth <= el.clientWidth + 1)
          );
        });
      await expect(etiqueta).toBeVisible();
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await expect.poll(completa).toBe(true);
      await etiqueta.tap();
      await expect(page.locator('fin-inicio-tableta fin-inicio-estadistica')).toBeVisible();
      await expect.poll(completa).toBe(true);
    });
  });
}
