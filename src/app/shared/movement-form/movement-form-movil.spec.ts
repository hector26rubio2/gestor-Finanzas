import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { ExchangeRatesApi } from '@core/api/exchange-rates.api';
import { P } from '@core/modelo';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AppStore, type Movement } from '@core/state';
import { addDaysToIso } from '@core/utils/dates';
import { datosDe } from '@testing/datos-de-prueba';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import { MovementFormComponent } from './movement-form';

const categoria = (id: string, name: string, type = 2) => ({
  id,
  name,
  type,
  color: '#0f766e',
  icon: 'utensils',
  parent: null,
  isActive: true,
  createdAt: '2026-09-01',
});

const movimiento = (id: string, extra: Partial<Movement>): Movement => ({
  id,
  date: '2026-09-02',
  description: `Movimiento ${id}`,
  accountId: 'a1',
  category: 'Comida',
  kind: 'expense',
  amount: -1000,
  status: 'confirmed',
  ...extra,
});

const nombres = ['Comida', 'Hogar', 'Ocio', 'Salud', 'Viajes', 'Ropa', 'Mascotas', 'Regalos', 'Otros'];

async function abrir(
  contexto: { kind: string; movement?: Movement; operationType?: string } = { kind: '' },
  tamano: 'compacto' | 'medio' | 'expandido' = 'compacto',
) {
  window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      pantallaDe(tamano),
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      { provide: FinanceApiClient, useValue: { dashboard: vi.fn(() => of(null)) } },
      {
        provide: ExchangeRatesApi,
        useValue: {
          exchangeRate: (par: { from: string; to: string; date: string }) =>
            of({ from: par.from, to: par.to, asOf: par.date, rate: '4100', source: 'provider' }),
        },
      },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.user.set({
    ...USUARIO_DE_PRUEBA,
    capabilities: [
      P.movimientos.ver,
      P.movimientos.crear,
      P.movimientos.transferencias.crear,
      P.movimientos.avances.crear,
    ],
  });
  datosDe({
    accounts: [
      { id: 'a1', name: 'Ahorros', type: 'savings', currency: 'COP', openingBalance: 0 },
      { id: 'a2', name: 'Efectivo', type: 'cash', currency: 'COP', openingBalance: 0 },
    ],
    categories: nombres.map((nombre, i) => categoria(`c${i}`, nombre)),
    movements: [movimiento('m1', { category: 'Viajes' }), movimiento('m2', { category: 'Viajes' })],
  }).aplicarEn(store);
  store.form.set(contexto);
  const fixture = TestBed.createComponent(MovementFormComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const raiz = document.body;
  const cambios = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  return { fixture, store, componente: fixture.componentInstance.f, raiz, cambios };
}

describe('formulario de movimiento en móvil', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('al crear abre con Gasto elegido y ya muestra los campos', async () => {
    const { componente, raiz } = await abrir();
    expect(componente.model.kind).toBe('expense');
    expect(raiz.querySelector('[data-slot="ayuda-de-tipo"]')).toBeNull();
    expect(raiz.querySelector('[data-slot="monto-destacado"]')).not.toBeNull();
  });

  it.each(['compacto', 'medio', 'expandido'] as const)(
    '%s: avance ofrece tasa propia aun con una cuota',
    async (tamano) => {
      const { componente, raiz } = await abrir({ kind: 'expense', operationType: 'advance' }, tamano);
      expect(componente.model.operationType).toBe('advance');
      expect(componente.model.installmentTotal).toBe(1);
      const tasa = raiz.querySelector<HTMLInputElement>('input[name="installmentRate"]');
      expect(tasa).not.toBeNull();
      expect(tasa?.closest('details:not([open])')).toBeNull();
    },
  );

  it.each([
    ['compacto', 'transfer'],
    ['medio', 'transfer'],
    ['expandido', 'transfer'],
    ['compacto', 'advance'],
    ['medio', 'advance'],
    ['expandido', 'advance'],
  ] as const)('%s %s USD muestra un solo importe original y tipo de cambio', async (tamano, operationType) => {
    const { componente, store, raiz, cambios } = await abrir({ kind: 'expense', operationType }, tamano);
    store.data.update((data) => ({
      ...data,
      accounts: [
        ...data.accounts,
        { id: 'usd1', name: 'USD uno', type: 'savings', currency: 'USD', openingBalance: 0 },
        { id: 'usd2', name: 'USD dos', type: 'savings', currency: 'USD', openingBalance: 0 },
        { id: 'visa-usd', name: 'Visa USD', type: 'credit', currency: 'USD', openingBalance: 0, limit: 10000 },
      ],
    }));
    componente.model.accountId = operationType === 'advance' ? 'visa-usd' : 'usd1';
    componente.model.targetId = 'usd2';
    await cambios();
    expect(componente.model.operationType).toBe(operationType);
    expect(componente.visibility().showCurrency).toBe(true);
    expect(raiz.querySelector('input[name="amount"]')).toBeNull();
    expect(raiz.querySelectorAll('input[name="originalAmount"]')).toHaveLength(1);
    expect(raiz.querySelectorAll('input[name="exchangeRate"]')).toHaveLength(1);
    expect(raiz.querySelectorAll('input[name="installmentRate"]')).toHaveLength(operationType === 'advance' ? 1 : 0);
  });

  it('respeta el tipo precargado y el del movimiento que se edita', async () => {
    expect((await abrir({ kind: 'income' })).componente.model.kind).toBe('income');
    const editado = movimiento('x', { kind: 'income', amount: 500 });
    expect((await abrir({ kind: 'income', movement: editado })).componente.model.kind).toBe('income');
  });

  it('en escritorio abre Gasto por defecto y solicita foco en importe sin alterar tipos pedidos', async () => {
    const { componente, raiz } = await abrir({ kind: '' }, 'expandido');
    expect(componente.model.kind).toBe('expense');
    expect(componente.enfocarMontoInicial).toBe(true);
    expect(raiz.querySelector('input[name=amount]')).not.toBeNull();
  });

  it('en tableta usa su propia composición, sin chips móviles, y preselecciona gasto', async () => {
    const { componente, raiz } = await abrir({ kind: '' }, 'medio');
    expect(componente.model.kind).toBe('expense');
    expect(raiz.querySelector('[data-slot="formulario-tableta"]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="chips-de-fecha"]')).toBeNull();
    expect(raiz.querySelector('[data-slot="abrir-categorias-movimiento"]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="rejilla-de-categorias"]')).toBeNull();
    expect(raiz.querySelector('[data-slot="acciones-del-formulario"]')).not.toBeNull();
  });

  it('el importe lleva la moneda de la cuenta como prefijo', async () => {
    const { raiz } = await abrir();
    expect(raiz.querySelector('[data-slot="moneda-del-monto"]')?.textContent?.trim()).toBe('COP');
    expect(raiz.querySelector('input[name="amount"]')).not.toBeNull();
  });

  it('los chips de fecha ponen la fecha y reflejan el valor actual', async () => {
    const { componente, raiz, cambios, store } = await abrir();
    const chips = () => [...raiz.querySelectorAll<HTMLButtonElement>('[data-slot="chips-de-fecha"] button')];
    expect(chips().map((chip) => chip.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
    expect(raiz.querySelector('fin-date-field')).toBeNull();

    chips()[1].click();
    await cambios();
    expect(componente.model.date).toBe(addDaysToIso(store.hoy(), -1));
    expect(chips().map((chip) => chip.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);

    chips()[2].click();
    await cambios();
    expect(chips()[2].getAttribute('aria-pressed')).toBe('true');
    expect(raiz.querySelector('fin-date-field')).not.toBeNull();

    chips()[0].click();
    await cambios();
    expect(componente.model.date).toBe(store.hoy());
    expect(raiz.querySelector('fin-date-field')).toBeNull();
  });

  it('una fecha que no es hoy ni ayer abre con Otra fecha activa', async () => {
    const { raiz } = await abrir({ kind: 'expense', movement: movimiento('v', { date: '2026-01-05' }) });
    const chips = [...raiz.querySelectorAll<HTMLButtonElement>('[data-slot="chips-de-fecha"] button')];
    expect(chips[2].getAttribute('aria-pressed')).toBe('true');
    expect(raiz.querySelector('fin-date-field')).not.toBeNull();
  });

  it('la hora está oculta tras «+ Añadir hora» y sale al pulsarlo', async () => {
    const { raiz, cambios } = await abrir();
    expect(raiz.querySelector('input[name="time"]')).toBeNull();
    raiz.querySelector<HTMLButtonElement>('[data-slot="anadir-hora"]')!.click();
    await cambios();
    expect(raiz.querySelector('input[name="time"]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="anadir-hora"]')).toBeNull();
  });

  it('si el movimiento ya tiene hora la muestra directamente', async () => {
    const editado = { ...movimiento('h', { date: '2026-09-02' }), hora: '10:30' };
    const { raiz } = await abrir({ kind: 'expense', movement: editado });
    expect(raiz.querySelector('input[name="time"]')).not.toBeNull();
  });

  it('la categoría se elige en una rejilla radio con las más usadas primero y una celda Más', async () => {
    const { componente, raiz, cambios } = await abrir();
    const celdas = () => [...raiz.querySelectorAll<HTMLButtonElement>('[data-slot="categoria-icono"]')];
    expect(celdas().length).toBe(7);
    expect(celdas()[0].textContent).toContain('Viajes');
    expect(celdas().every((celda) => celda.getAttribute('role') === 'radio')).toBe(true);

    celdas()[2].click();
    await cambios();
    expect(celdas()[2].textContent).toContain(componente.model.category);
    expect(componente.model.category).not.toBe('');
    expect(celdas()[2].getAttribute('aria-checked')).toBe('true');
    expect(celdas()[0].getAttribute('aria-checked')).toBe('false');

    expect(raiz.querySelector('[data-tour="form-categoria"] [data-slot="select-trigger"]')).toBeNull();
    raiz.querySelector<HTMLButtonElement>('[data-slot="categoria-mas"]')!.click();
    await cambios();
    expect(raiz.querySelector('[data-tour="form-categoria"] [data-slot="select-trigger"]')).not.toBeNull();
  });

  it('las cuentas son chips radio que escriben en el mismo modelo', async () => {
    const { componente, raiz, cambios } = await abrir();
    const chips = () => [...raiz.querySelectorAll<HTMLButtonElement>('[data-slot="chips-de-cuenta"] button')];
    expect(chips().length).toBe(2);
    chips()[1].click();
    await cambios();
    expect(componente.model.accountId).toBe('a2');
    expect(chips()[1].getAttribute('aria-checked')).toBe('true');
    expect(chips()[0].getAttribute('aria-checked')).toBe('false');
  });

  it('Más opciones va cerrado y lleva responsable y recurrencia', async () => {
    const { raiz } = await abrir();
    const detalles = raiz.querySelector<HTMLDetailsElement>('[data-slot="mas-opciones"]')!;
    expect(detalles.open).toBe(false);
    expect(detalles.querySelector('[data-tour="form-atribucion"]')).not.toBeNull();
    expect(detalles.querySelector('[data-tour="form-recurrente"]')).not.toBeNull();
    expect(raiz.querySelector('[data-tour="form-descripcion"]')?.closest('details')).toBeNull();
  });

  it('Más opciones abre si el movimiento ya tiene valores no predeterminados', async () => {
    const editado = { ...movimiento('r', {}), recurring: true };
    const { raiz } = await abrir({ kind: 'expense', movement: editado });
    expect(raiz.querySelector<HTMLDetailsElement>('[data-slot="mas-opciones"]')!.open).toBe(true);
  });

  it('Más opciones abre cuando un campo avanzado trae error', async () => {
    const { raiz, componente, cambios } = await abrir();
    componente.errores.definir({ installmentTotal: 'mal' });
    await cambios();
    expect(raiz.querySelector<HTMLDetailsElement>('[data-slot="mas-opciones"]')!.open).toBe(true);
  });

  it.each(['compacto', 'medio', 'expandido'] as const)(
    '%s: transferencia cruzada muestra ambas cantidades y tasa solo extranjera',
    async (tamano) => {
      const { componente, store, raiz, cambios } = await abrir({ kind: 'expense', operationType: 'transfer' }, tamano);
      store.data.update((data) => ({
        ...data,
        accounts: [
          ...data.accounts,
          { id: 'usd', name: 'USD', type: 'savings', currency: 'USD', openingBalance: 0 },
          { id: 'eur', name: 'EUR', type: 'savings', currency: 'EUR', openingBalance: 0 },
        ],
      }));
      componente.model.accountId = 'a1';
      componente.model.targetId = 'usd';
      store.data.update((data) => ({ ...data }));
      await cambios();
      expect(raiz.querySelector('input[name="amount"]')).not.toBeNull();
      expect(raiz.querySelector('input[name="destinationAmount"]')).not.toBeNull();
      expect(raiz.querySelector('input[name="destinationRate"]')).not.toBeNull();
      expect(raiz.querySelector('input[name="exchangeRate"]')).toBeNull();
      componente.model.accountId = 'eur';
      store.data.update((data) => ({ ...data }));
      await cambios();
      expect(raiz.querySelector('input[name="originalAmount"]')).not.toBeNull();
      expect(raiz.querySelector('input[name="exchangeRate"]')).not.toBeNull();
      expect(raiz.querySelector('input[name="destinationAmount"]')).not.toBeNull();
      expect(raiz.querySelector('input[name="destinationRate"]')).not.toBeNull();
      componente.model.targetId = 'a1';
      store.data.update((data) => ({ ...data }));
      await cambios();
      expect(raiz.querySelector('input[name="destinationAmount"]')).not.toBeNull();
      expect(raiz.querySelector('input[name="destinationRate"]')).toBeNull();
    },
  );
  it.each(['compacto', 'medio', 'expandido'] as const)(
    '%s: gasto en billetera USD consulta USD/COP y conserva tasa exacta de la fecha',
    async (tamano) => {
      const { componente, store, raiz, cambios } = await abrir({ kind: 'expense' }, tamano);
      const tasas = TestBed.inject(ExchangeRatesApi);
      const consulta = vi
        .spyOn(tasas, 'exchangeRate')
        .mockImplementation((par) =>
          of({ from: par.from, to: par.to, asOf: par.date, rate: '4123.456789', source: 'manual' }),
        );
      store.data.update((datos) => ({
        ...datos,
        accounts: [
          ...datos.accounts,
          { id: 'wallet-usd', name: 'Billetera USD', type: 'wallet', currency: 'USD', openingBalance: 1000 },
        ],
      }));
      componente.model.accountId = 'wallet-usd';
      await cambios();
      expect(consulta).toHaveBeenCalledWith({ from: 'USD', to: 'COP', date: componente.model.date });
      expect(componente.model.originalCurrency).toBe('USD');
      expect(componente.model.exchangeRateExact).toBe('4123.456789');
      expect(raiz.querySelector<HTMLInputElement>('input[name=exchangeRate]')?.value).toBe('4.123,456789');
      expect(raiz.querySelector('input[name=amount]')).toBeNull();
    },
  );
});
