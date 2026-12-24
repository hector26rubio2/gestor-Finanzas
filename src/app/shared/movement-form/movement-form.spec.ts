import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { DateFieldComponent } from '@ui/date-field/date-field';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { P } from '@core/modelo';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { ExchangeRatesApi } from '@core/api/exchange-rates.api';
import { AppStore, CatalogCommands, MovementCommands, type Movement } from '@core/state';
import { ApiRequestError } from '@core/http/api-http-client';
import { MovementFormComponent } from './movement-form';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import { pantallaDe } from '@testing/pantalla-de-prueba';

function prepararFormulario(preparar: (store: AppStore) => void = () => {}) {
  window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      pantallaDe('expandido'),
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      { provide: FinanceApiClient, useValue: { dashboard: vi.fn(() => of(null)) } },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [P.movimientos.ver, P.movimientos.crear] });
  store.form.set({ kind: 'expense' });
  preparar(store);
  return TestBed.createComponent(MovementFormComponent).componentInstance.f;
}

describe('formulario de movimiento: el modelo se escribe con un contrato', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('preselecciona la predeterminada, la última usada que el tipo admita o la primera disponible', () => {
    const cuenta = (id: string, type: 'savings' | 'credit', isDefault = false) => ({
      id,
      name: id,
      type,
      currency: 'COP',
      openingBalance: 0,
      isDefault,
    });
    const usada = (accountId: string, date: string, anulado = false) =>
      ({ id: accountId + date, accountId, date, anulado, kind: 'expense', amount: -1 }) as Movement;
    const elegida = (kind: 'expense' | 'income', movements: Movement[], predeterminada = false) => {
      TestBed.resetTestingModule();
      return prepararFormulario((store) => {
        store.form.set({ kind });
        store.data.update((data) => ({
          ...data,
          accounts: [
            cuenta('visa', 'credit'),
            cuenta('ahorros', 'savings'),
            cuenta('nomina', 'savings', predeterminada),
          ],
          movements,
        }));
      }).model.accountId;
    };
    const usos = [usada('ahorros', '2026-12-01'), usada('visa', '2026-12-10'), usada('nomina', '2026-12-20', true)];
    expect(elegida('expense', [])).toBe('ahorros');
    expect(elegida('expense', usos)).toBe('visa');
    expect(elegida('income', usos)).toBe('ahorros');
    expect(elegida('expense', usos, true)).toBe('nomina');
  });

  it('arranca con el tipo que mando el almacén y la operación normal', () => {
    const componente = prepararFormulario();

    expect(componente.model.kind).toBe('expense');
    expect(componente.model.operationType).toBe('normal');
    expect(componente.effectiveKind()).toBe('expense');
  });

  it('ignora un tipo de movimiento que no pertenece al contrato', () => {
    const componente = prepararFormulario();

    componente.setKind('transfer');

    expect(componente.model.kind).toBe('expense');
    expect(componente.effectiveKind()).toBe('expense');
  });

  it('cambia de tipo cuando el valor sí pertenece al contrato', () => {
    const componente = prepararFormulario();

    componente.setKind('income');

    expect(componente.model.kind).toBe('income');
  });

  it('ignora un tipo de operación que no pertenece al contrato', () => {
    const componente = prepararFormulario();

    componente.setOperationType('inventada');

    expect(componente.model.operationType).toBe('normal');
    expect(componente.effectiveKind()).toBe('expense');
  });

  it('la operación transferencia se refleja en el tipo efectivo', () => {
    const componente = prepararFormulario();

    componente.setOperationType('transfer');

    expect(componente.model.operationType).toBe('transfer');
    expect(componente.effectiveKind()).toBe('transfer');
  });

  it('una fecha futura se avisa en el formulario y no dispara toast ni guardado', async () => {
    const componente = prepararFormulario();
    const ejecutar = vi.spyOn(componente.actions, 'run');
    const manana = new Date(`${TestBed.inject(AppStore).hoy()}T12:00:00`);
    manana.setDate(manana.getDate() + 1);
    componente.model.date = manana.toISOString().slice(0, 10);
    componente.model.amount = 1000;

    await componente.submit();

    expect(componente.error()).toBe(componente.i18n.t('form.movement.error.dateInFuture'));
    expect(ejecutar).not.toHaveBeenCalled();
  });

  it('un monto 0 se avisa en el formulario y no dispara toast ni guardado', async () => {
    const componente = prepararFormulario();
    const ejecutar = vi.spyOn(componente.actions, 'run');
    componente.model.date = TestBed.inject(AppStore).hoy();
    componente.model.amount = 0;

    await componente.submit();

    expect(componente.error()).toBe(componente.i18n.t('form.movement.error.amountPositive'));
    expect(componente.errores.de('amount')).toBe(componente.error());
    expect(componente.errorResumen()).toBe(componente.i18n.t('form.movement.error.reviewFields'));
    expect(componente.anunciarErrorResumen()).toBe(false);
    expect(ejecutar).not.toHaveBeenCalled();
    expect(componente.errores.de('description')).toBe('');
    const monto = document.createElement('input');
    monto.name = 'amount';
    componente.model.amount = 12345;
    componente.alEditar({ target: monto } as unknown as Event);
    expect(componente.errores.de('amount')).toBe('');
    expect(componente.error()).toBe('');
  });

  it('una billetera USD fija moneda original y reporta el monto original inválido una sola vez', async () => {
    const componente = prepararFormulario();
    const store = TestBed.inject(AppStore);
    store.data.update((datos) => ({
      ...datos,
      accounts: [{ id: 'usd', name: 'Billetera USD', type: 'wallet', currency: 'USD', openingBalance: 100 }],
    }));
    Object.assign(componente.model, {
      accountId: 'usd',
      originalCurrency: 'COP',
      originalAmount: 0,
      exchangeRate: 4100,
      amount: 0,
      date: store.hoy(),
    });
    expect(componente.monedaDeOperacion()).toBe('USD');
    await componente.submit();
    expect(componente.error()).toBe(componente.i18n.t('form.movement.error.originalAmountPositive'));
    expect(componente.errores.de('originalAmount')).toBe(componente.error());
    expect(componente.errorResumen()).toBe(componente.i18n.t('form.movement.error.reviewFields'));
    expect(componente.anunciarErrorResumen()).toBe(false);
  });

  it('Escape cierra el formulario solo cuando no hay selector abierto', () => {
    const componente = prepararFormulario();
    const store = TestBed.inject(AppStore);
    const formulario = document.createElement('form');
    const boton = document.createElement('button');
    boton.setAttribute('aria-haspopup', 'dialog');
    boton.setAttribute('aria-expanded', 'true');
    formulario.appendChild(boton);
    formulario.addEventListener('keydown', (evento) => componente.cerrarConEscape(evento as KeyboardEvent));
    formulario.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(store.form()).not.toBeNull();
    boton.setAttribute('aria-expanded', 'false');
    formulario.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(store.form()).toBeNull();
  });

  it('el selector de fecha no deja elegir despues de hoy', async () => {
    prepararFormulario();
    const fixture = TestBed.createComponent(MovementFormComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const selector = fixture.debugElement.query(By.directive(DateFieldComponent))
      .componentInstance as DateFieldComponent;

    expect(selector.max()).toBe(TestBed.inject(AppStore).hoy());
  });
});

describe('formulario de movimiento: crear cuenta al vuelo', () => {
  beforeEach(() => TestBed.resetTestingModule());

  async function abrir(permisos: readonly string[]) {
    window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        pantallaDe('expandido'),
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
        { provide: FinanceApiClient, useValue: { dashboard: vi.fn(() => of(null)) } },
        { provide: ExchangeRatesApi, useValue: { exchangeRate: () => of(null) } },
      ],
    });
    const store = TestBed.inject(AppStore);
    store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [P.movimientos.ver, P.movimientos.crear, ...permisos] });
    store.form.set({ kind: 'expense' });
    const fixture = TestBed.createComponent(MovementFormComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, store, componente: fixture.componentInstance.f };
  }

  const accesoRapido = () => document.body.querySelector<HTMLButtonElement>('[data-tour="form-cuenta-nueva"]');

  it('la hora comparte celda con la fecha para que el gasto quepa en el diálogo de escritorio', async () => {
    const { fixture } = await abrir([]);
    const celdaDe = (marca: string) =>
      document.body.querySelector(`[data-tour="${marca}"]`)?.closest('[data-slot="fecha-y-hora"]');

    expect(celdaDe('form-fecha')).toBeTruthy();
    expect(celdaDe('form-hora')).toBe(celdaDe('form-fecha'));
    fixture.destroy();
  });
  const guardarCuenta = () => document.body.querySelector<HTMLButtonElement>('[data-tour="form-cuenta-guardar"]')!;
  const formularioDeCuenta = () => document.body.querySelector('[data-tour="form-cuenta-guardar"]');

  async function esperar(fixture: { detectChanges(): void; whenStable(): Promise<unknown> }) {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('con permiso de cuentas muestra «Nueva cuenta» junto al selector de cuenta', async () => {
    await abrir([P.cuentas.crear, P.cuentas.ahorro.crear]);

    expect(accesoRapido()?.getAttribute('aria-label')).toBe('Nueva cuenta');
  });

  it('sin permiso para crear cuentas no aparece el acceso rápido', async () => {
    await abrir([P.cuentas.ver]);

    expect(accesoRapido()).toBeNull();
  });

  it('al guardar la cuenta nueva queda seleccionada y lo escrito sigue intacto', async () => {
    const { fixture, store, componente } = await abrir([P.cuentas.crear, P.cuentas.efectivo.crear]);
    const creada = { id: 'cuenta-nueva', name: 'Billetera', type: 'cash', currency: 'COP', openingBalance: 0 } as const;
    vi.spyOn(TestBed.inject(CatalogCommands), 'createAccount').mockResolvedValue(creada);
    componente.model['description'] = 'Almuerzo';
    componente.model['amount'] = 12000;

    accesoRapido()!.click();
    await esperar(fixture);
    expect(formularioDeCuenta()).not.toBeNull();
    const nombre = document.body.querySelector<HTMLInputElement>('input[name="cuenta.name"]')!;
    nombre.value = 'Billetera';
    nombre.dispatchEvent(new Event('input'));
    await esperar(fixture);
    guardarCuenta().click();

    await vi.waitFor(() => expect(componente.model['accountId']).toBe('cuenta-nueva'));
    await esperar(fixture);
    expect(componente.model['description']).toBe('Almuerzo');
    expect(componente.model['amount']).toBe(12000);
    expect(store.form()?.kind).toBe('expense');
    expect(formularioDeCuenta()).toBeNull();
  });

  it('cancelar vuelve al movimiento tal como estaba', async () => {
    const { fixture, store, componente } = await abrir([P.cuentas.crear, P.cuentas.ahorro.crear]);
    componente.model['description'] = 'Mercado';
    const crear = vi.spyOn(TestBed.inject(CatalogCommands), 'createAccount');

    accesoRapido()!.click();
    await esperar(fixture);
    const cancelar = guardarCuenta().parentElement!.querySelector<HTMLButtonElement>('button')!;
    cancelar.click();
    await esperar(fixture);

    expect(formularioDeCuenta()).toBeNull();
    expect(componente.model['description']).toBe('Mercado');
    expect(componente.model['accountId']).toBe('');
    expect(store.form()?.kind).toBe('expense');
    expect(crear).not.toHaveBeenCalled();
  });
});

describe('formulario de movimiento: tasa del movimiento que se edita', () => {
  beforeEach(() => TestBed.resetTestingModule());

  const guardado = {
    id: 'mov-1',
    date: '2026-10-01',
    description: 'Vuelo',
    accountId: 'usd',
    category: 'Viajes',
    kind: 'expense',
    amount: -39_990,
    status: 'confirmed',
    originalCurrency: 'USD',
    originalAmount: 10,
    exchangeRate: 3999,
    exchangeRateExact: '3999.000000000001',
  } as const;

  function editar(sobre: Partial<Movement>) {
    prepararFormulario();
    TestBed.inject(AppStore).form.set({ kind: 'expense', movement: { ...guardado, ...sobre } });
    return TestBed.createComponent(MovementFormComponent).componentInstance.f;
  }

  it('carga la tasa guardada con su texto exacto', () => {
    const componente = editar({});

    expect(componente.model.exchangeRate).toBe(3999);
    expect(componente.model.exchangeRateExact).toBe('3999.000000000001');
  });

  it('un movimiento en la moneda base no arrastra su tasa 1 como tasa en dólares', () => {
    const componente = editar({ originalCurrency: 'COP', exchangeRate: 1, exchangeRateExact: '1' });

    expect(componente.model.exchangeRate).toBeNull();
    expect(componente.model.exchangeRateExact).toBeUndefined();
  });

  it('un movimiento nuevo arranca sin tasa', () => {
    expect(prepararFormulario().model.exchangeRate).toBeNull();
  });
});

describe('formulario de movimiento: errores por campo de la API', () => {
  beforeEach(() => TestBed.resetTestingModule());

  function conRespuestaInvalida(errors: Record<string, string[]>) {
    const componente = prepararFormulario();
    const comandos = TestBed.inject(MovementCommands);
    vi.spyOn(comandos, 'validar').mockReturnValue(null);
    vi.spyOn(comandos, 'asentar').mockRejectedValue(new ApiRequestError(400, { title: 'Validación', errors }));
    return componente;
  }

  it('marca cada campo que la API rechazó en vez de un solo error global', async () => {
    const componente = conRespuestaInvalida({ 'amount.amount': ['Debe ser mayor a 0'], Description: ['Obligatoria'] });
    componente.model.amount = 12345;
    componente.model.description = 'Borrador sintético';

    await componente.submit();

    expect(componente.errores.de('amount')).toBe('Debe ser mayor a 0');
    expect(componente.errores.de('description')).toBe('Obligatoria');
    expect(componente.model.amount).toBe(12345);
    expect(componente.model.description).toBe('Borrador sintético');
    expect(componente.error()).not.toBe('');
  });

  it('al corregir un campo se limpia solo su error', async () => {
    const componente = conRespuestaInvalida({ 'amount.amount': ['Mal'], Description: ['Mal'] });
    await componente.submit();

    const entrada = document.createElement('input');
    entrada.setAttribute('name', 'amount');
    componente.alEditar({ target: entrada } as unknown as Event);

    expect(componente.errores.de('amount')).toBe('');
    expect(componente.errores.de('description')).toBe('Mal');
    expect(componente.error()).not.toBe('');
    entrada.setAttribute('name', 'description');
    componente.alEditar({ target: entrada } as unknown as Event);
    expect(componente.errores.de('description')).toBe('');
    expect(componente.error()).toBe('');
  });
});

describe('formulario de movimiento sin tipo elegido', () => {
  it('el formulario genérico nuevo abre con gasto y monto visible', async () => {
    prepararFormulario();
    const store = TestBed.inject(AppStore);
    store.form.set({ kind: '' } as never);
    const fixture = TestBed.createComponent(MovementFormComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.f.model.kind).toBe('expense');
    expect(document.body.querySelector('input[name=amount]')).not.toBeNull();
    expect(document.body.querySelector('[data-slot=ayuda-de-tipo]')).toBeNull();
    fixture.destroy();
  });
});

describe('formulario de movimiento: título según intención', () => {
  beforeEach(() => TestBed.resetTestingModule());

  const base: Movement = {
    id: 'mov-1',
    date: '2026-12-01',
    description: 'Mercado',
    amount: -50,
    category: 'Comida',
    accountId: 'cuenta-1',
    kind: 'expense',
    status: 'confirmed',
  } as Movement;

  it('un movimiento existente se titula como edición', () => {
    const componente = prepararFormulario();
    TestBed.inject(AppStore).form.set({ kind: 'expense', accountId: 'cuenta-1', movement: base });

    expect(componente.title()).toBe('Editar movimiento');
  });

  it('un duplicado sin id se titula como movimiento nuevo', () => {
    const componente = prepararFormulario();
    TestBed.inject(AppStore).form.set({ kind: 'expense', accountId: 'cuenta-1', movement: { ...base, id: '' } });

    expect(componente.title()).toBe('Nuevo movimiento');
  });
});
