import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '../support/fixtures';
import { ir } from '../support/ui';
import { apiUrl, webUrl } from '../support/entorno';

const archivo = join(process.cwd(), 'src/app/shared/tutorial/catalogo-de-guias.ts');
const declaradas = Array.from(readFileSync(archivo, 'utf8').matchAll(/^    id: '([^']+)',/gm), ([, id]) => id);
const pasoActual = (texto: string) => Number(texto.match(/Paso\s+(\d+)\s+de\s+\d+/)?.[1] ?? 0);

interface Resultado {
  id: string;
  inicioMs: number | null;
  declarados: number;
  vistos: number[];
  titulos: string[];
  destino: string;
  error?: string;
}

test('TUT-CAT todas las guías ofrecidas inician y recorren sus pasos reales sin guardar operaciones', async ({
  page,
  vigilancia,
  apiComo,
  semilla,
}, info) => {
  test.setTimeout(420_000);
  test.skip(
    !/^finanzas_e2e_tutorial_\d+$/.test(process.env.E2E_DB_NAME ?? ''),
    'Solo base local descartable de tutoriales',
  );
  for (const url of [apiUrl, webUrl]) expect(new URL(url).hostname).toBe('localhost');
  const admin = await apiComo('superadmin');
  const sesion = await admin.exigir<{ organization: { id: string } }>('GET', '/api/v1/session');
  await admin.exigir('PUT', '/api/v1/superadmin/feature-flags/import', {
    organizationId: sesion.organization.id,
    userId: null,
    isEnabled: true,
  });
  const nombreTablero = 'E2E tablero para el recorrido';
  await admin.exigir('POST', '/api/v1/dashboards', { name: nombreTablero });
  const tarjetas = await admin.exigir<
    | Array<{
        id: string;
        name: string;
        creditLimit: unknown;
        cycle: unknown;
        issuer: string | null;
        lastFour: string | null;
        terms: Record<string, unknown>;
        isActive: boolean;
      }>
    | {
        items: Array<{
          id: string;
          name: string;
          creditLimit: unknown;
          cycle: unknown;
          issuer: string | null;
          lastFour: string | null;
          terms: Record<string, unknown>;
          isActive: boolean;
        }>;
      }
  >('GET', '/api/v1/cards');
  const tarjeta = (Array.isArray(tarjetas) ? tarjetas : tarjetas.items).find((t) => t.id === semilla.tarjeta);
  expect(tarjeta?.id, 'tarjeta ficticia de la semilla').toBe(semilla.tarjeta);
  await admin.exigir('PUT', '/api/v1/cards/' + semilla.tarjeta, {
    name: tarjeta!.name,
    creditLimit: tarjeta!.creditLimit,
    cycle: tarjeta!.cycle,
    issuer: tarjeta!.issuer,
    lastFour: tarjeta!.lastFour,
    terms: { ...tarjeta!.terms, dualCurrency: true },
    isActive: true,
  });
  const ayer = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  await admin.exigir('POST', '/api/v1/recurrences', {
    name: 'E2E recurrente para el recorrido',
    movementTemplate: 2,
    amount: { amount: '20000', currency: 'COP' },
    target: { account: semilla.cuentas.ahorros },
    schedule: { frequency: 1, interval: 1, start: ayer, end: null, dayOfMonth: null, dayOfWeek: null },
  });
  await admin.exigir('POST', '/api/v1/loans', {
    date: ayer,
    direction: 1,
    counterparty: semilla.catalogos['persona'],
    amount: { amount: '120000', currency: 'COP' },
    account: semilla.cuentas.ahorros,
    product: 0,
    termMonths: 3,
    monthlyRate: 0,
    description: 'E2E prestamo para el recorrido',
    idempotencyKey: 'e2e-tutorial-catalogo-prestamo',
  });
  // Compra confirmada con tercero real: es el ejemplo elegible para compartir sin guardar desde la guía.
  await admin.exigir('POST', '/api/v1/movements', {
    date: ayer,
    kind: 20,
    effect: 2,
    flow: 2,
    amount: { amount: '50000', currency: 'COP' },
    links: {
      card: semilla.tarjeta,
      category: semilla.catalogos['mercado'],
      counterparty: semilla.catalogos['persona'],
    },
    description: 'E2E compra elegible para el recorrido',
    installments: 1,
    idempotencyKey: 'e2e-tutorial-catalogo-compra-compartida',
  });
  await page.setViewportSize({ width: 2560, height: 1080 });
  const ruta = 'settings?section=tutorial';
  const catalogo = page.getByTestId('lista-amplia-de-tutoriales');
  const detalle = page.getByTestId('detalle-amplio-de-tutorial');
  const popover = page.locator('.driver-popover');
  const progreso = popover.locator('.driver-popover-progress-text');
  const titulo = popover.locator('.driver-popover-title');
  const marcado = page.locator('.driver-active-element').first();
  const activo = page.locator('body.driver-active');
  await ir(page, ruta);
  await expect(catalogo).toBeVisible();
  const visibles = await catalogo
    .locator('[data-guia]')
    .evaluateAll((elementos) => elementos.map((el) => el.getAttribute('data-guia')));
  expect(visibles.sort(), 'el propietario sintético debe ver todas las guías declaradas').toEqual(
    [...declaradas].sort(),
  );
  const marca = vigilancia.marca();
  const resultados: Resultado[] = [];

  const seleccion = process.env.E2E_TUTORIALES_IDS?.split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  expect(seleccion?.every((id) => declaradas.includes(id)) ?? true, 'selección de guías conocida').toBe(true);
  const porRecorrer = seleccion?.length ? declaradas.filter((id) => seleccion.includes(id)) : declaradas;
  for (const id of porRecorrer) {
    const resultado: Resultado = { id, inicioMs: null, declarados: 0, vistos: [], titulos: [], destino: '' };
    resultados.push(resultado);
    try {
      if (!page.url().includes('/settings?section=tutorial')) await ir(page, ruta);
      const guia = catalogo.locator(`[data-guia="${id}"]`).getByRole('button');
      const nombre = (await guia.locator('span').first().innerText()).trim();
      await guia.click({ timeout: 5000 });
      await expect(guia).toHaveAttribute('aria-pressed', 'true');
      await expect(detalle.getByRole('heading', { name: nombre, exact: true })).toBeVisible();
      const pasos = await detalle.locator('ol li').allTextContents();
      resultado.declarados = pasos.length;
      const inicio = performance.now();
      await detalle.getByRole('button', { name: 'Empezar' }).click({ timeout: 5000 });
      await expect(popover).toBeVisible({ timeout: 12_000 });
      resultado.inicioMs = Math.round(performance.now() - inicio);
      resultado.destino = new URL(page.url()).pathname;

      for (let limite = 0; limite <= pasos.length && (await activo.count()) > 0; limite += 1) {
        const textoProgreso = await progreso.innerText();
        const numero = pasoActual(textoProgreso);
        const textoTitulo = (await titulo.innerText()).trim();
        expect(numero, textoProgreso).toBeGreaterThan(0);
        expect(textoTitulo, id + ' paso ' + numero).toBe(pasos[numero - 1]?.trim());
        await expect(marcado).toBeVisible({ timeout: 5000 });
        expect(await marcado.evaluate((el) => el !== document.body && el !== document.documentElement)).toBe(true);
        resultado.vistos.push(numero);
        resultado.titulos.push(textoTitulo);
        if (id === 'compra-tarjeta' && numero === 2) {
          await page.locator('[data-tour="form-tipo-compra"]').getByRole('combobox').click({ timeout: 3000 });
          await page.getByRole('option', { name: 'Compras internacionales', exact: true }).click({ timeout: 3000 });
        }
        if (id === 'compra-tarjeta' && numero === 3) {
          await page.locator('[data-tour="form-cuotas"] input').fill('3');
          await expect(page.locator('[data-tour="form-tasa-cuotas"]')).toBeVisible();
        }
        if (id === 'operar-inversion' && numero === 2) {
          await page.locator('[data-tour="form-operacion-tipo"]').getByRole('combobox').click({ timeout: 3000 });
          await page.getByRole('option', { name: 'Compra', exact: true }).click({ timeout: 3000 });
          await expect(page.locator('[data-tour="form-operacion-cantidad"]')).toBeVisible();
        }
        if (id === 'tableros' && numero === 1) {
          await page.locator('[data-tour="tableros-selector"]').getByRole('combobox').click({ timeout: 3000 });
          await page.getByRole('option', { name: nombreTablero, exact: true }).click({ timeout: 5000 });
          await expect(page.locator('[data-tour="tablero-fijar"]')).toBeVisible();
        }
        await expect(popover.getByRole('button', { name: /^(Siguiente|Terminar)$/ })).toBeVisible();
        await popover.getByRole('button', { name: /^(Siguiente|Terminar)$/ }).click({ timeout: 5000 });
        await expect
          .poll(
            () =>
              page.evaluate((anterior) => {
                if (!document.body.classList.contains('driver-active')) return true;
                const actual = document.querySelector('.driver-popover-progress-text');
                return (
                  !!actual?.getClientRects().length &&
                  !!actual.textContent &&
                  actual.textContent.trim() !== anterior.trim()
                );
              }, textoProgreso),
            { timeout: 12_000, message: 'avance autónomo del tutorial ' + id },
          )
          .toBe(true);
      }
      await expect(popover).toHaveCount(0, { timeout: 4000 });
    } catch (error) {
      resultado.error = String(error).split('\n').slice(0, 3).join(' ');
      await page.keyboard.press('Escape');
      await ir(page, ruta);
    }
    console.info(
      '[TUT-CAT] %s %s ms %s/%s | %s%s',
      id,
      resultado.inicioMs,
      resultado.vistos.length,
      resultado.declarados,
      resultado.vistos.join(','),
      resultado.error ? ' | ' + resultado.error : '',
    );
  }

  await info.attach('auditoria-de-tutoriales.json', {
    body: JSON.stringify(resultados, null, 2),
    contentType: 'application/json',
  });
  expect(
    vigilancia.exitosasDesde(
      marca,
      /^(POST|PUT|PATCH|DELETE) \/api\/v1\/(movements(?!\/search)|accounts|people|obligations|investments|planning|loans|recurrences|cards|dashboards|shared-purchases)\b/,
    ),
    'avanzar el tutorial no registra cambios financieros',
  ).toEqual([]);
  expect(
    resultados
      .filter(
        (r) => r.error || r.vistos.length !== r.declarados || r.vistos.some((numero, indice) => numero !== indice + 1),
      )
      .map(({ id, error, vistos, declarados }) => ({ id, error, vistos, declarados })),
    'con la semilla de cobertura se debe ver cada paso de cada guía, en orden',
  ).toEqual([]);
});
