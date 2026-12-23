import { execFileSync } from 'node:child_process';
import type { Page } from '@playwright/test';
import { apiUrl, carril, identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { dialogo, ir } from '../support/ui';
import { hoy } from '../support/tablero';

const dinero = (amount: number, currency = 'COP') => ({ amount: String(amount), currency });
const antiguo = '2024-01-15';
const numeroCOP = (texto: string) => Number(texto.replace(/[^\d]/g, '') || '0');

function sembrarObligacionUSD(encargo: { acreedorCOP: string; acreedorUSD: string; nombre: string; monto: number }) {
  const contenedor = process.env.E2E_DB_CONTAINER ?? '';
  // Este fixture de obligación histórica nunca debe escribir en una base habitual,
  // ni siquiera aunque cambie el URL de la API.
  if (
    !/^finanzas-pg18-qa-alcance-deuda-\d+$/.test(contenedor) ||
    !/^finanzas_e2e_alcance_deuda_\d+$/.test(carril.dbName) ||
    carril.apiPort === 5198
  )
    throw new Error('El fixture USD requiere su contenedor y base sintéticos exclusivos');
  const sql = String.raw`
WITH plantilla AS (
  SELECT organization_id, "OwnerUserId"
  FROM finanzas.obligations WHERE "CounterpartyId" = :'acreedor_cop'::uuid AND "Currency" = 'COP'
), obligacion AS (
  INSERT INTO finanzas.obligations ("Id","Name","Kind","Currency","Principal","AnnualRate","CounterpartyId","IsClosed","TermsJson",organization_id,created_at,"OwnerUserId")
  SELECT gen_random_uuid(), :'nombre', 2, 'USD', :'monto'::numeric, 0, :'acreedor_usd'::uuid, false,
    jsonb_build_object('OpenedOn', :'fecha', 'Product', 0, 'MonthlyRate', 0, 'BorrowedCard', true, 'BorrowedCardName', 'Fixture histórico USD'),
    organization_id, now(), "OwnerUserId" FROM plantilla
  RETURNING "Id",organization_id,"OwnerUserId"
)
INSERT INTO finanzas.obligation_entries ("Id","ObligationId","Type","Date","PrincipalDelta","InterestDelta","Note",organization_id,created_at,"OwnerUserId")
SELECT gen_random_uuid(),"Id",2,:'fecha'::date,:'monto'::numeric,0,'Obligación histórica USD de prueba',organization_id,now(),"OwnerUserId" FROM obligacion;
`;
  const salida = execFileSync(
    'docker',
    [
      'exec',
      '-i',
      contenedor,
      'psql',
      '-U',
      'finanzas',
      '-d',
      carril.dbName,
      '-v',
      'ON_ERROR_STOP=1',
      '-v',
      'acreedor_cop=' + encargo.acreedorCOP,
      '-v',
      'acreedor_usd=' + encargo.acreedorUSD,
      '-v',
      'nombre=' + encargo.nombre,
      '-v',
      'monto=' + encargo.monto,
      '-v',
      'fecha=' + hoy(),
    ],
    { input: sql, encoding: 'utf8' },
  );
  expect(salida).toContain('INSERT 0 1');
}
async function deudasDelPlan(page: Page) {
  await ir(page, 'planning');
  await page.getByRole('tab', { name: 'Deudas', exact: true }).click();
  const plegado = page.locator('[data-tour=planificacion-abrir-deudas]');
  await expect(plegado).toBeVisible();
  if ((await plegado.getAttribute('aria-expanded')) === 'false') await plegado.click();
  const lista = page.locator('fin-deudas-del-plan');
  await expect(
    lista
      .getByRole('checkbox')
      .first()
      .or(lista.getByText('No tienes deudas registradas.', { exact: false }))
      .first(),
  ).toBeVisible();
  return lista;
}

test.describe('QA búsqueda global remota y alcance de deuda', () => {
  test.use({ viewport: { width: 2560, height: 1080 } });
  test.beforeEach(() => {
    test.skip(
      !/^finanzas_e2e[\w]*$/.test(carril.dbName) || new URL(apiUrl).hostname !== 'localhost' || carril.apiPort === 5198,
      'Solo un carril PostgreSQL sintético separado de la API habitual',
    );
  });

  test('Mercado busca texto y categoría de movimientos históricos fuera de primera página y abre detalle', async ({
    page,
    apiComo,
    semilla,
    vigilancia,
  }, info) => {
    const api = await apiComo('superadmin');
    const tag = identificadorDeCorrida;
    const desc = 'Mercado histórico remoto ' + tag;
    const categoriaNombre = 'Mercado archivo QA ' + tag;
    const descSoloCategoria = 'Pago archivado QA ' + tag;
    const categoria = await api.exigir<{ id: string }>('POST', '/api/v1/categories', {
      name: categoriaNombre,
      type: 2,
      color: '#64748b',
      icon: 'cart',
    });
    const registrar = (date: string, description: string, category: string, amount = 5000) =>
      api.exigir<{ id: string }>('POST', '/api/v1/movements', {
        date,
        kind: 2,
        effect: 2,
        flow: 2,
        amount: dinero(amount),
        links: { account: semilla.cuentas.ahorros, category },
        description,
        idempotencyKey: description,
      });
    const porTexto = await registrar(antiguo, desc, semilla.catalogos.servicios);
    const porCategoria = await registrar(antiguo, descSoloCategoria, categoria.id, 7777);
    for (let i = 0; i < 24; i++)
      await registrar(hoy(), 'QA movimiento reciente ' + tag + ' ' + i, semilla.catalogos.servicios);
    const primera = await api.exigir<{ items: { id: string }[] }>('POST', '/api/v1/movements/search', {
      filter: {},
      page: { page: 1, size: 20 },
      sortBy: 0,
      direction: 1,
    });
    expect(primera.items).toHaveLength(20);
    expect(primera.items.map((m) => m.id)).not.toContain(porTexto.id);
    expect(primera.items.map((m) => m.id)).not.toContain(porCategoria.id);
    await ir(page, 'dashboard');
    const buscar = async (texto: string) => {
      await page.keyboard.press('Control+k');
      const entrada = dialogo(page).locator('input').first();
      await expect(entrada).toBeFocused();
      await entrada.fill(texto);
    };
    const marca = vigilancia.marcaDeLecturas();
    await buscar('Mercado');
    await expect(page.locator('[data-value="categoria-' + semilla.catalogos.mercado + '"]')).toBeVisible();
    const entrada = dialogo(page).locator('input').first();
    await entrada.fill(desc);
    const resultadoTexto = page.locator('[data-value="mov-' + porTexto.id + '"]');
    await expect(resultadoTexto).toContainText(desc);
    await resultadoTexto.click();
    const inspector = page.locator('[data-superficie=inspector]');
    await expect(inspector).toContainText(desc);
    await expect(inspector).toContainText(/5[.,]000/);
    await inspector.getByRole('button', { name: 'Cerrar panel', exact: true }).click();
    await buscar(categoriaNombre);
    await expect(page.locator('[data-value="categoria-' + categoria.id + '"]')).toBeVisible();
    const resultadoCategoria = page.locator('[data-value="mov-' + porCategoria.id + '"]');
    await expect(resultadoCategoria).toContainText(descSoloCategoria);
    await resultadoCategoria.click();
    await expect(inspector).toContainText(descSoloCategoria);
    await expect(inspector).toContainText(/7[.,]777/);
    const remotas = vigilancia.lecturasDesde(marca).filter((ruta) => ruta.startsWith('/api/v1/movements/search'));
    expect(remotas.length).toBeGreaterThanOrEqual(3);
    await info.attach('evidencia-mercado', {
      body: JSON.stringify({
        primeraPagina: primera.items.length,
        fuera: [porTexto.id, porCategoria.id],
        consultasRemotas: remotas.length,
      }),
      contentType: 'application/json',
    });
  });

  test('Inicio deuda tarjetas, Personas obligaciones y Planificación saldo de escenario base COP no mezclan USD', async ({
    page,
    apiComo,
    semilla,
  }, info) => {
    test.skip(
      !/^finanzas-pg18-qa-alcance-deuda-\d+$/.test(process.env.E2E_DB_CONTAINER ?? '') ||
        !/^finanzas_e2e_alcance_deuda_\d+$/.test(carril.dbName),
      'Fixture histórico USD requiere contenedor exclusivo de alcance',
    );
    const api = await apiComo('superadmin');
    const tag = identificadorDeCorrida;
    const deudaCOP = 5_905_800;
    const obligacionCOP = 57_000_000;
    const deudaUSD = 123.45;
    const obligacionUSD = 250.5;
    const nombres = {
      cardCOP: 'QA Tarjeta COP ' + tag,
      cardUSD: 'QA Tarjeta USD ' + tag,
      personaCOP: 'QA Acreedor COP ' + tag,
      personaUSD: 'QA Acreedor USD ' + tag,
    };
    const deudaCards = async () => {
      const cards = await api.exigir<{ id: string; currency: string }[]>('GET', '/api/v1/cards');
      const statuses = await Promise.all(
        cards.map((c) =>
          api.exigir<{ debt: { amount: string; currency: string } }>('GET', '/api/v1/cards/' + c.id + '/status'),
        ),
      );
      return statuses.filter((c) => c.debt.currency === 'COP').reduce((suma, c) => suma + Number(c.debt.amount), 0);
    };
    const cupoBaseCards = async () => {
      const cards = await api.exigir<{ id: string; currency: string; creditLimit: { amount: string } }[]>(
        'GET',
        '/api/v1/cards',
      );
      const base = cards.filter((card) => card.currency === 'COP');
      const statuses = await Promise.all(
        base.map((card) => api.exigir<{ debt: { amount: string } }>('GET', '/api/v1/cards/' + card.id + '/status')),
      );
      return base.reduce(
        (suma, card, i) => suma + Math.max(0, Number(card.creditLimit.amount) - Number(statuses[i].debt.amount)),
        0,
      );
    };
    type Posicion = {
      counterparty: { id: string };
      ownDebt: { amount: string; currency: string };
      otherCurrencies?: { currency: string; ownDebt: { amount: string } }[];
    };
    const posiciones = () => api.exigir<Posicion[]>('GET', '/api/v1/people/debt-positions');
    const personaTotal = (p: Posicion[]) =>
      p.filter((x) => x.ownDebt.currency === 'COP').reduce((suma, x) => suma + Number(x.ownDebt.amount), 0);
    const inicioCards = await deudaCards();
    const inicioPersonas = personaTotal(await posiciones());
    const listaAntes = await deudasDelPlan(page);
    const saldosDeFilas = async (lista: ReturnType<Page['locator']>) =>
      (
        await lista
          .locator('article input[finMonto]')
          .evaluateAll((items) => items.map((input) => (input as HTMLInputElement).value))
      ).map(numeroCOP);
    const inicioPlan = (await saldosDeFilas(listaAntes)).reduce((suma, n) => suma + n, 0);
    expect(inicioPlan).toBeGreaterThanOrEqual(inicioCards);
    const crearTarjeta = async (name: string, currency: string, amount: number) => {
      const card = await api.exigir<{ id: string }>('POST', '/api/v1/cards', {
        name,
        currency,
        creditLimit: dinero(currency === 'COP' ? 20_000_000 : 2000, currency),
        cycle: { statementDay: 25, paymentDueDay: 10 },
        terms: {
          purchaseApr: { rate: '0' },
          cashAdvanceApr: { rate: '0' },
          internationalPurchaseApr: { rate: '0' },
          deferredDefaultApr: { rate: '0' },
          minimumPaymentRate: { rate: '0.05' },
          gracePeriodDays: 20,
        },
        lastFour: currency === 'COP' ? '2233' : '2234',
      });
      await api.exigir('POST', '/api/v1/movements', {
        date: hoy(),
        kind: 20,
        effect: 2,
        flow: 2,
        amount: dinero(amount, currency),
        ...(currency === 'USD' ? { rate: '4000' } : {}),
        links: { card: card.id, category: semilla.catalogos.mercado },
        installments: 1,
        description: name,
        idempotencyKey: name,
      });
      const status = await api.exigir<{ debt: { amount: string; currency: string } }>(
        'GET',
        '/api/v1/cards/' + card.id + '/status',
      );
      expect(status.debt.currency).toBe(currency);
      expect(Number(status.debt.amount)).toBe(amount);
    };
    await crearTarjeta(nombres.cardCOP, 'COP', deudaCOP);
    await crearTarjeta(nombres.cardUSD, 'USD', deudaUSD);
    const pCOP = await api.exigir<{ id: string }>('POST', '/api/v1/people', { displayName: nombres.personaCOP });
    const pUSD = await api.exigir<{ id: string }>('POST', '/api/v1/people', { displayName: nombres.personaUSD });
    await api.exigir('POST', '/api/v1/loans', {
      date: hoy(),
      direction: 2,
      counterparty: pCOP.id,
      amount: dinero(obligacionCOP),
      account: semilla.cuentas.ahorros,
      product: 0,
      monthlyRate: 0,
      termMonths: 12,
      description: nombres.personaCOP,
      idempotencyKey: nombres.personaCOP,
    });
    // El contrato actual de alta de préstamos no trae tasa FX: para verificar
    // la consulta de pasivos históricos en USD no fabricamos un asiento base.
    sembrarObligacionUSD({
      acreedorCOP: pCOP.id,
      acreedorUSD: pUSD.id,
      nombre: nombres.personaUSD,
      monto: obligacionUSD,
    });
    const pos = await posiciones();
    const esperadoHome = inicioCards + deudaCOP;
    const esperadoPeople = inicioPersonas + obligacionCOP;
    expect(await deudaCards()).toBe(esperadoHome);
    expect(personaTotal(pos)).toBe(esperadoPeople);
    expect(
      Number(
        pos.find((p) => p.counterparty.id === pUSD.id)?.otherCurrencies?.find((x) => x.currency === 'USD')?.ownDebt
          .amount,
      ),
    ).toBe(obligacionUSD);

    await ir(page, 'dashboard');
    const home = page
      .locator('fin-resumen-cuentas')
      .getByText('Deuda en tarjetas (COP)', { exact: true })
      .locator('..');
    await expect(home).toBeVisible();
    await expect.poll(async () => numeroCOP(await home.innerText())).toBe(esperadoHome);
    await info.attach('inicio-deuda', { body: await home.innerText(), contentType: 'text/plain' });
    const cupo = home.locator('..').getByText('Cupo disponible (COP)', { exact: true }).locator('..');
    await expect(cupo).toBeVisible();
    const cupoBase = await cupoBaseCards();
    const cupoVisible = numeroCOP(await cupo.innerText());
    await info.attach('inicio-cupo', {
      body: JSON.stringify({ cupoBase, cupoVisible, texto: await cupo.innerText() }),
      contentType: 'application/json',
    });
    expect(cupoVisible, 'no sumar cupo USD en el total COP').toBe(cupoBase);
    const otrasMonedas = page.locator('[data-slot=tarjetas-otras-monedas]');
    await expect(otrasMonedas).toContainText('Deuda en tarjetas (USD)');
    await expect(otrasMonedas).toContainText(/USD\s+123[.,]45/);
    await expect(otrasMonedas).toContainText('Cupo disponible (USD)');
    await expect(otrasMonedas).toContainText(/USD\s+1[.,]876[.,]55/);
    const usdCards = page.locator('[data-slot=tarjetas-por-pagar]').filter({ hasText: nombres.cardUSD });
    await expect(usdCards).toContainText(/USD\s+123[.,]45/);

    await ir(page, 'people');
    const indicador = page.locator('fin-personas-indicadores fin-indicador').filter({ hasText: 'Les debo' });
    await expect(indicador).toContainText('Obligaciones con personas y entidades');
    await expect
      .poll(async () => numeroCOP(await indicador.locator('[data-slot=cifra-del-indicador]').innerText()))
      .toBe(esperadoPeople);
    await expect(page.locator('fin-personas-aviso-monedas')).toContainText('Hay deudas en otra moneda');
    await info.attach('personas-deuda', { body: await indicador.innerText(), contentType: 'text/plain' });

    const lista = await deudasDelPlan(page);
    const cardFila = lista.locator('article').filter({ hasText: nombres.cardCOP });
    const prestamoFila = lista.locator('article').filter({ hasText: nombres.personaCOP });
    await expect(cardFila).toHaveCount(1);
    await expect(prestamoFila).toHaveCount(1);
    expect(numeroCOP(await cardFila.locator('input[finMonto]').inputValue())).toBe(deudaCOP);
    expect(numeroCOP(await prestamoFila.locator('input[finMonto]').inputValue())).toBe(obligacionCOP);
    await expect(lista.getByText(nombres.cardUSD, { exact: false })).toHaveCount(0);
    await expect(lista.getByText(nombres.personaUSD, { exact: false })).toHaveCount(0);
    const etiquetasPlan = (await page.locator('main').innerText())
      .split('\n')
      .filter((l) => /deuda|moneda base|bimoneda|escenario/i.test(l));
    await info.attach('etiquetas-plan', { body: JSON.stringify(etiquetasPlan), contentType: 'application/json' });
    const plan = (await saldosDeFilas(lista)).reduce((suma, n) => suma + n, 0);
    expect(plan - inicioPlan).toBe(deudaCOP + obligacionCOP);
    const deudaResumen = page.locator('[data-tour=planificacion-abrir-deudas]');
    await expect(deudaResumen).toContainText('Deudas del escenario (COP)');
    await expect(deudaResumen).toContainText(/62[.,]905[.,]800/);
    expect(plan).not.toBe(esperadoHome);
    expect(plan).not.toBe(esperadoPeople);
    await info.attach('alcances-deuda-base', {
      body: JSON.stringify(
        {
          inicioCards,
          inicioPersonas,
          inicioPlan,
          esperadoHome,
          esperadoPeople,
          plan,
          monedaBase: 'COP',
          excluidoUSD: { deudaUSD, obligacionUSD },
          nombres,
        },
        null,
        2,
      ),
      contentType: 'application/json',
    });
  });
});
