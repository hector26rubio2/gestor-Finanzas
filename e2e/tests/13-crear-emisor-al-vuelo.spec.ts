import { apiUrl, identificadorDeCorrida } from '../support/entorno';
import { expect, test } from '../support/fixtures';
import { atajo, dialogo, guardarDialogo, ir } from '../support/ui';

test.describe('Entidad emisora', () => {
  test('CTA-11 se elige o se crea la entidad desde el formulario de cuenta', async ({ page, vigilancia }) => {
    const banco = `E2E Banco ${identificadorDeCorrida}`;
    const cuenta = `E2E Cuenta con banco ${identificadorDeCorrida}`;
    await ir(page, 'accounts');
    await atajo(page, 'n', 'c');
    const formulario = dialogo(page);
    const nombre = formulario.locator('input[name="cuenta.name"]');
    await expect(nombre).toHaveValue('');

    const cuentaEnEdicion = page.locator('form:has(input[name="cuenta.name"]):visible');
    const nombreCuenta = cuentaEnEdicion.locator('input[name="cuenta.name"]');
    await nombreCuenta.fill(cuenta);
    const saldo = cuentaEnEdicion.locator('input[name="cuenta.opening"]');
    await saldo.fill('5000');
    const saldoAntes = await saldo.inputValue();
    const entidad = cuentaEnEdicion.getByRole('combobox', { name: /Entidad emisora/ });
    const alta = page.locator('[data-slot=alta-entidad-flotante]');
    const plus = cuentaEnEdicion.getByRole('button', { name: 'Nueva entidad' });
    await plus.click();
    await expect(alta).toBeVisible();
    const marca = vigilancia.marca();
    await alta.getByRole('textbox', { name: 'Entidad emisora' }).fill(banco);
    await alta.getByRole('button', { name: 'Guardar' }).click();
    await expect.poll(() => vigilancia.exitosasDesde(marca, /POST .*people/).length).toBe(1);
    await expect(alta).toBeHidden();
    await expect(entidad).toHaveValue(banco);
    await expect(nombreCuenta).toHaveValue(cuenta);
    await expect(saldo).toHaveValue(saldoAntes);
    expect(vigilancia.exitosasDesde(marca, /POST .*accounts/)).toHaveLength(0);

    await guardarDialogo(page, vigilancia, /POST .*accounts/);

    const personas = (await (await page.request.get(`${apiUrl}/api/v1/people`)).json()) as {
      id: string;
      displayName: string;
    }[];
    const creado = personas.find((p) => p.displayName === banco);
    expect(creado, 'la entidad existe').toBeTruthy();
    const cuentas = (await (await page.request.get(`${apiUrl}/api/v1/accounts`)).json()) as {
      name: string;
      issuerEntity?: { id: string } | null;
    }[];
    expect(cuentas.find((c) => c.name === cuenta)?.issuerEntity?.id, 'la cuenta quedó con ese emisor').toBe(creado!.id);
  });
});
