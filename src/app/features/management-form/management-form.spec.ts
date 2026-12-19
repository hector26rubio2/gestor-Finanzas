import { BudgetsStore } from '../budgets/budgets.store';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { P } from '@core/modelo';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AppStore, CatalogCommands } from '@core/state';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import { ManagementFormComponent } from './management-form';

async function abrir(kind: 'category' | 'person' | 'recurrence' | 'investment' = 'person', targetId?: string) {
  window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: BudgetsStore, useValue: { fijar: vi.fn() } },
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      { provide: FinanceApiClient, useValue: { dashboard: vi.fn(() => of(null)) } },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.user.set({
    ...USUARIO_DE_PRUEBA,
    capabilities: [
      P.cuentas.categorias.crear,
      P.cuentas.categorias.editar,
      P.personas.ver,
      P.personas.crear,
      P.calendario.recurrencias.crear,
      P.patrimonio.inversiones.crear,
      P.patrimonio.inversiones.editar,
    ],
  });
  store.form.set({ kind, targetId });
  const fixture = TestBed.createComponent(ManagementFormComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  const refrescar = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
  };
  return { fixture, componente: fixture.componentInstance, refrescar };
}

async function escribir(fixture: ComponentFixture<ManagementFormComponent>, nombre: string, valor: string) {
  const campo = document.body.querySelector<HTMLInputElement>(`input[name="gestion.${nombre}"]`)!;
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  await fixture.whenStable();
}

async function enviar(fixture: ComponentFixture<ManagementFormComponent>) {
  document.body.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('formulario de persona o entidad', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('una persona pide correo y una entidad no', async () => {
    const { componente, refrescar } = await abrir();
    expect(document.body.querySelector('input[name="gestion.email"]')).not.toBeNull();

    componente.elegirTipoDePersona('institution');
    await refrescar();

    expect(document.body.querySelector('input[name="gestion.email"]')).toBeNull();
    expect(document.body.querySelector('fin-segmented')).not.toBeNull();
  });

  it('una entidad se guarda sin correo aunque se hubiera escrito uno', async () => {
    const { componente } = await abrir();
    const createPerson = vi.spyOn(TestBed.inject(CatalogCommands), 'createPerson').mockResolvedValue(undefined);
    componente.modelo.update((datos) => ({ ...datos, name: 'Banco Uno', email: 'algo@banco.test' }));
    componente.elegirTipoDePersona('institution');

    await componente.save();

    expect(createPerson).toHaveBeenCalledWith('Banco Uno', '', expect.anything(), 'institution');
  });

  it('un nombre vacío muestra el error en el campo y no guarda', async () => {
    const { fixture } = await abrir();
    const createPerson = vi.spyOn(TestBed.inject(CatalogCommands), 'createPerson').mockResolvedValue(undefined);

    await escribir(fixture, 'name', '   ');
    await enviar(fixture);

    expect(createPerson).not.toHaveBeenCalled();
    expect(document.body.querySelector('input[name="gestion.name"]')?.getAttribute('aria-invalid')).toBe('true');
    expect(document.body.querySelector('[role=alert]')?.textContent).toContain('El nombre es obligatorio.');
  });

  it('un correo mal escrito bloquea el envío y uno vacío no', async () => {
    const { fixture } = await abrir();
    const createPerson = vi.spyOn(TestBed.inject(CatalogCommands), 'createPerson').mockResolvedValue(undefined);
    await escribir(fixture, 'name', 'Ana');

    await escribir(fixture, 'email', 'ana-sin-arroba');
    await enviar(fixture);
    expect(createPerson).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Escribe un correo válido.');

    await escribir(fixture, 'email', '');
    await enviar(fixture);
    expect(createPerson).toHaveBeenCalledOnce();
  });
});

describe('formulario de recurrencia', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('exige monto positivo y una cuenta válida antes de guardar', async () => {
    const { fixture } = await abrir('recurrence');
    const createRecurrence = vi.spyOn(TestBed.inject(CatalogCommands), 'createRecurrence').mockResolvedValue(undefined);

    await escribir(fixture, 'name', 'Arriendo');
    await escribir(fixture, 'amount', '0');
    await enviar(fixture);

    expect(createRecurrence).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('El monto debe ser mayor a 0.');
    expect(document.body.textContent).toContain('Selecciona una cuenta válida.');
  });
});

describe('formulario de inversión', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('el campo Nombre tiene nombre accesible', async () => {
    await abrir('investment');

    expect(document.body.querySelector('input[name="gestion.name"]')?.getAttribute('aria-label')).toBe('Nombre');
  });

  it('crear envía riesgo, símbolo y la entidad por identificador', async () => {
    const { componente } = await abrir('investment');
    const createInvestment = vi.spyOn(TestBed.inject(CatalogCommands), 'createInvestment').mockResolvedValue(undefined);
    expect(document.body.querySelector('input[name="gestion.symbol"]')).not.toBeNull();
    expect(
      document.body.querySelector('[data-tour="form-inversion-institucion"] input[role="combobox"]'),
    ).not.toBeNull();
    const store = TestBed.inject(AppStore);
    store.data.update((datos) => ({
      ...datos,
      people: [
        { id: 'entidad-1', name: 'Banco Andino', kind: 'institution', owed: 0, owing: 0 },
        { id: 'persona-1', name: 'Laura', kind: 'person', owed: 0, owing: 0 },
      ],
    }));
    expect(componente.opcionesDeEntidad().map((entidad) => entidad.value)).toEqual(['', 'entidad-1']);
    componente.elegirEntidad('entidad-1');
    componente.modelo.update((datos) => ({
      ...datos,
      name: 'ETF',
      risk: '3',
      symbol: 'VOO',
      currency: 'USD',
    }));

    await componente.save();

    expect(createInvestment).toHaveBeenCalledWith('ETF', 'CDT', 'USD', {
      risk: 3,
      symbol: 'VOO',
      institution: '',
      institutionId: 'entidad-1',
    });
  });

  it('editar precarga instrumento, riesgo y símbolo y los guarda', async () => {
    window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
        { provide: FinanceApiClient, useValue: { dashboard: vi.fn(() => of(null)) } },
      ],
    });
    const store = TestBed.inject(AppStore);
    store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [P.patrimonio.inversiones.editar] });
    store.data.update((data) => ({
      ...data,
      investments: [
        {
          id: 'i1',
          name: 'Fondo',
          type: 'Fondo',
          cost: 1,
          value: 1,
          currency: 'COP',
          risk: 'Alto',
          symbol: 'FND',
          netContributions: 0,
          sinValoracion: true,
        },
      ],
    }));
    store.form.set({ kind: 'investment', targetId: 'i1' });
    const updateInvestment = vi.spyOn(TestBed.inject(CatalogCommands), 'updateInvestment').mockResolvedValue(undefined);
    const fixture = TestBed.createComponent(ManagementFormComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.modelo()).toMatchObject({ instrument: 'Fondo', risk: '3', symbol: 'FND' });

    await fixture.componentInstance.save();

    expect(updateInvestment).toHaveBeenCalledWith('i1', {
      name: 'Fondo',
      instrumentType: 'Fondo',
      risk: 3,
      symbol: 'FND',
    });
  });

  it('los campos de inversión tienen nombre accesible', async () => {
    await abrir('investment');

    const sinNombre = [...document.body.querySelectorAll<HTMLInputElement>('form input')].filter(
      (control) =>
        !control.closest('fin-select') &&
        !control.getAttribute('aria-label')?.trim() &&
        !Array.from(control.labels ?? []).some((etiqueta) => etiqueta.textContent?.trim()),
    );

    expect(sinNombre.map((control) => control.outerHTML.slice(0, 90))).toEqual([]);
  });

  it('el monto de una recurrencia muestra el separador de miles y guarda el número exacto', async () => {
    const { fixture } = await abrir('recurrence');

    await escribir(fixture, 'amount', '2350000');

    const campo = document.body.querySelector<HTMLInputElement>('input[name="gestion.amount"]')!;
    expect(campo.value).toBe('2.350.000');
    expect(fixture.componentInstance.modelo().amount).toBe(2_350_000);
  });
});

describe('formulario de gestión: aspecto', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('el pie permite envolver y sus botones miden 44 px en móvil', async () => {
    await abrir('person');
    const pie = document.body.querySelector('footer')!;

    expect(pie.className).toContain('flex-wrap');
    pie.querySelectorAll('button').forEach((boton) => expect(boton.className).toContain('max-[599.98px]:min-h-11'));
  });

  it('el color de categoría por defecto es de la paleta sobria', async () => {
    const { componente } = await abrir('person');

    expect(componente.modelo().color).toBe('#115e59');
  });
});

describe('categoría con límite mensual', () => {
  it('valida antes de crear y reintenta solo el límite tras un fallo parcial', async () => {
    const { componente, fixture } = await abrir('category');
    const crear = vi.spyOn(TestBed.inject(CatalogCommands), 'crearCategoriaParaLimite').mockResolvedValue({
      id: 'cat',
      name: 'Prueba',
      type: 2,
      color: 'red',
      icon: 'tag',
      isActive: true,
      parent: null,
      createdAt: '',
    });
    const fijar = vi
      .spyOn(TestBed.inject(BudgetsStore), 'fijar')
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    await escribir(fixture, 'name', 'Prueba');
    for (const invalido of ['0', '-1', 'abc']) {
      componente.limite.set(invalido);
      await componente.save();
      expect(crear).not.toHaveBeenCalled();
      expect(componente.error()).toBeTruthy();
    }
    componente.limite.set('1200');
    await componente.save();
    expect(componente.error()).toBeTruthy();
    expect(componente.store.form()).not.toBeNull();
    await componente.save();
    expect(crear).toHaveBeenCalledTimes(1);
    expect(fijar).toHaveBeenCalledTimes(2);
    expect(fijar).toHaveBeenLastCalledWith('cat', 1200);
    expect(componente.store.form()).toBeNull();
  });
});
