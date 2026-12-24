import type { Page } from '@playwright/test';
import { expect, test } from '../support/fixtures';
import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { nombres } from '../support/semilla';
import {
  atajo,
  buscarMovimientos,
  dialogo,
  elegir,
  esperarMovimiento,
  guardarMovimiento,
  ir,
  panelLateral,
} from '../support/ui';

interface EstadoContable {
  cuentas: Record<string, number>;
  tarjetas: Record<string, number>;
}

async function estadoContable(page: Page): Promise<EstadoContable> {
  const respuesta = await page.request.get(apiUrl + '/api/v1/bootstrap');
  expect(respuesta.ok()).toBe(true);
  const { balances, cards } = (await respuesta.json()) as {
    cards: { id: string; currency: string }[];
    balances: {
      asOf: string;
      accounts: { account: { id: string }; balance: { amount: string } }[];
      cards: { cardId: string; debt: { amount: string } }[];
    };
  };
  // La deuda publicada no puede ser negativa; un saldo a favor se consume antes de aumentar deuda.
  // Reconstruimos el neto firmado a partir de los asientos de la misma moneda y fecha.
  const tarjetas = Object.fromEntries(cards.map((c) => [c.id, 0]));
  const monedas = Object.fromEntries(cards.map((c) => [c.id, c.currency]));
  for (let pagina = 1; ; pagina++) {
    const libro = await page.request.post(apiUrl + '/api/v1/movements/search', {
      data: { page: { page: pagina, size: 100 }, filter: { cards: Object.keys(tarjetas) } },
    });
    expect(libro.ok()).toBe(true);
    const { items, hasNext } = (await libro.json()) as {
      items: {
        date: string;
        flow: number;
        amount: { original: { currency: string; amount: string }; base: { amount: string } };
        reversalOf: string | null;
        links: { card: string };
      }[];
      hasNext: boolean;
    };
    for (const asiento of items) {
      if (asiento.date > balances.asOf) continue;
      const id = asiento.links.card;
      const monto = Number(
        asiento.amount.original.currency === monedas[id] ? asiento.amount.original.amount : asiento.amount.base.amount,
      );
      tarjetas[id] += monto * (asiento.flow === 2 ? 1 : asiento.flow === 1 ? -1 : 0) * (asiento.reversalOf ? -1 : 1);
    }
    if (!hasNext) break;
  }
  for (const saldo of balances.cards) {
    expect(Number(saldo.debt.amount)).toBeCloseTo(Math.max(0, tarjetas[saldo.cardId]), 6);
  }
  return {
    cuentas: Object.fromEntries(balances.accounts.map((c) => [c.account.id, Number(c.balance.amount)])),
    tarjetas,
  };
}

async function comprobarDosPatas(
  page: Page,
  descripcion: string,
  antes: EstadoContable,
  kind: number,
  monto: number,
  direccion: 1 | -1,
): Promise<void> {
  const patas = await buscarMovimientos(page, descripcion);
  expect(patas).toHaveLength(2);
  const cuenta = patas.find((m) => m.links.account)!;
  const tarjeta = patas.find((m) => m.links.card)!;
  expect(cuenta.links.account).toBeTruthy();
  expect(tarjeta.links.card).toBeTruthy();
  expect(cuenta.links.operation).toBeTruthy();
  expect(tarjeta.links.operation).toBe(cuenta.links.operation);
  const amount = { original: { amount: String(monto), currency: 'COP' } };
  expect(cuenta).toMatchObject({ kind, effect: 0, flow: direccion === 1 ? 1 : 2, amount });
  expect(tarjeta).toMatchObject({ kind, effect: 0, flow: direccion === 1 ? 2 : 1, amount });
  const cuentaId = cuenta.links.account!;
  const tarjetaId = tarjeta.links.card!;
  expect(antes.cuentas[cuentaId]).toBeDefined();
  expect(antes.tarjetas[tarjetaId]).toBeDefined();
  expect(await estadoContable(page)).toEqual({
    cuentas: { ...antes.cuentas, [cuentaId]: antes.cuentas[cuentaId] + direccion * monto },
    tarjetas: { ...antes.tarjetas, [tarjetaId]: antes.tarjetas[tarjetaId] + direccion * monto },
  });
}

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
] as const) {
  test.describe('Operaciones de tarjeta en Tableta ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test('avance guarda el valor y lo conserva despues de recargar', async ({ page, vigilancia }) => {
      const descripcion = 'E2E avance Tableta ' + width + ' ' + identificadorDeCorrida;
      await ir(page, 'movements');
      // Los atajos se registran en el componente diferido por idle.
      await expect(page.locator('fin-command-palette')).toBeAttached();
      await expect(page.locator('[data-tour=nuevo-movimiento]')).toBeVisible();
      const antes = await estadoContable(page);
      await atajo(page, 'n', 'a');
      await expect(page.locator('[data-slot=formulario-de-movimiento]')).toBeVisible();
      const resumen = await guardarMovimiento(page, vigilancia, {
        monto: 200_000,
        descripcion,
        selecciones: { 'Tarjeta del avance:': nombres.tarjeta, 'Cuenta donde entra el efectivo:': nombres.corriente },
      });
      expect(resumen).toMatch(/cash-advances/);
      await page.reload();
      await esperarMovimiento(page, descripcion, 200_000);
      await comprobarDosPatas(page, descripcion, antes, 24, 200_000, 1);
    });

    test('abono de tarjeta guarda motivo y monto despues de recargar', async ({ page, vigilancia }) => {
      const motivo = 'E2E abono Tableta ' + width + ' ' + identificadorDeCorrida;
      await ir(page, 'movements');
      // Los atajos se registran en el componente diferido por idle.
      await expect(page.locator('fin-command-palette')).toBeAttached();
      await expect(page.locator('[data-tour=nuevo-movimiento]')).toBeVisible();
      const antes = await estadoContable(page);
      await atajo(page, 'n', 'p');
      const panel = panelLateral(page);
      await expect(panel.getByText(/Valor del abono/)).toBeVisible();
      await panel.locator('input[inputmode=decimal]').first().fill('40000');
      await panel.getByLabel(/Motivo/).fill(motivo);
      const marca = vigilancia.marca();
      await panel.getByRole('button', { name: /Confirmar abono/ }).click();
      await expect.poll(() => vigilancia.exitosasDesde(marca, /card-payments/).length).toBeGreaterThan(0);
      await page.reload();
      await esperarMovimiento(page, motivo, 40_000);
      await comprobarDosPatas(page, motivo, antes, 21, 40_000, -1);
    });

    test('tarjeta prestada guarda deuda y cargo trazable sin afectar caja', async ({ page, vigilancia }) => {
      const descripcion = 'E2E prestada Tableta ' + width + ' ' + identificadorDeCorrida;
      const obligaciones = async () => {
        const respuesta = await page.request.get(apiUrl + '/api/v1/obligations');
        expect(respuesta.ok()).toBe(true);
        const cuerpo = await respuesta.json();
        return (Array.isArray(cuerpo) ? cuerpo : cuerpo.items) as { id: string; counterparty: { id: string } }[];
      };
      await ir(page, 'movements');
      // Los atajos se registran en el componente diferido por idle.
      await expect(page.locator('fin-command-palette')).toBeAttached();
      await expect(page.locator('[data-tour=nuevo-movimiento]')).toBeVisible();
      const anteriores = new Set((await obligaciones()).map((o) => o.id));
      const personas = await (await page.request.get(apiUrl + '/api/v1/people')).json();
      const prestamista = personas.find((p: { id: string; displayName: string }) => p.displayName === nombres.persona);
      expect(prestamista).toBeTruthy();
      const antes = await estadoContable(page);
      await atajo(page, 'n', 'g');
      const formulario = dialogo(page);
      await expect(page.locator('[data-slot=formulario-de-movimiento]')).toBeVisible();
      await elegir(formulario, 'Tipo:', 'Compra con tarjeta prestada');
      await expect(formulario.locator('[data-slot=select-trigger][aria-label^="Cuenta o tarjeta"]')).toHaveCount(0);
      await formulario.locator('input[name=borrowedCardName]').fill('Visa sintetica ' + width);
      const resumen = await guardarMovimiento(page, vigilancia, {
        monto: 120_000,
        descripcion,
        selecciones: { '¿Quién te prestó la tarjeta?:': nombres.persona },
      });
      expect(resumen).toMatch(/loans/);
      expect(resumen).not.toMatch(/movements/);
      await page.reload();
      await expect
        .poll(async () =>
          (await obligaciones()).some((o) => !anteriores.has(o.id) && o.counterparty.id === prestamista.id),
        )
        .toBe(true);
      const cargos = await buscarMovimientos(page, descripcion);
      expect(cargos).toHaveLength(1);
      const deuda = (await obligaciones()).find((o) => !anteriores.has(o.id) && o.counterparty.id === prestamista.id);
      expect(cargos[0]).toMatchObject({
        kind: 41,
        effect: 0,
        flow: 0,
        amount: { original: { amount: '120000', currency: 'COP' } },
        links: { account: null, card: null, obligation: deuda?.id },
      });
      expect(await estadoContable(page)).toEqual(antes);
    });
  });
}
