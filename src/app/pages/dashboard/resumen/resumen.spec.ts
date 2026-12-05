import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BudgetsApi, FinanceApiClient, ObligationsApi, PeopleApi } from '@core/api';
import { P, RUNTIME_CONFIG } from '@core/session';
import { AppStore } from '@core/state';
import type { Account, Movement } from '@core/state';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import type { TamanoDePantalla } from '@ui/pantalla';
import { resumenDeTotales } from '@shared/resumen-del-periodo';
import type { DatosDelTablero } from '../dashboard-datos';
import { DashboardPeriodo } from '../periodo/dashboard-periodo';
import { ResumenComponent } from './resumen';

const punto = (income: number, expense: number) => ({
  rango: { start: '2026-09-01', end: '2026-09-30' },
  income,
  expense,
  net: income - expense,
  movs: null,
});

function datosDeLaPantalla(cambios: Record<string, unknown> = {}): DatosDelTablero {
  return {
    income: signal(1200),
    expense: signal(600),
    net: signal(600),
    resumen: signal(resumenDeTotales(1200, 600)),
    historial: signal([punto(1000, 500), punto(1200, 600)]),
    historialAnual: signal([punto(800, 800)]),
    timeline: signal([
      { key: '2026-10-02', label: '02 oct', income: 1200, expense: 100 },
      { key: '2026-10-15', label: '15 oct', income: 0, expense: 500 },
    ]),
    movements: signal<readonly Movement[]>([]),
    categoryDistribution: signal([]),
    globalCategory: signal('all'),
    cargandoPeriodo: signal(false),
    alternarCategoria: vi.fn(),
    ...cambios,
  } as unknown as DatosDelTablero;
}

const dinero = (amount: string) => ({ amount, currency: 'COP' });
const posicion = (id: string, receivable: string) => ({
  counterparty: { id, name: id },
  receivable: dinero(receivable),
  ownDebt: dinero('0'),
  asOf: '2026-10-01',
});
const sinMovimientos = { items: [], page: 1, size: 100, total: 0, totalPages: 0, hasNext: false };

const TODOS = [
  P.dashboard.kpi.ingresos,
  P.dashboard.kpi.gastos,
  P.dashboard.kpi.balance,
  P.dashboard.widget.flujo,
  P.dashboard.widget.categorias,
  P.dashboard.widget.compromisos,
  P.cuentas.categorias.listar,
  P.personas.deudas.listar,
  P.calendario.ver,
];

function crearApi(cambios: Record<string, unknown> = {}) {
  return {
    debts: vi.fn(() => of([posicion('camilo', '5000')])),
    projectedCalendar: vi.fn((desde: string) =>
      of([{ recurrence: { id: 'r1', name: 'Arriendo' }, occurrence: desde, amount: dinero('1500'), kind: 1 }]),
    ),
    ...cambios,
  };
}

async function estabilizar(): Promise<void> {
  for (let vuelta = 0; vuelta < 3; vuelta += 1) {
    await TestBed.inject(ApplicationRef).whenStable();
    TestBed.tick();
  }
}

function montar(
  permisos: string[],
  datos: DatosDelTablero = datosDeLaPantalla(),
  api = crearApi(),
  cuentas: Account[] = [],
  tamano: TamanoDePantalla = 'expandido',
) {
  window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'https://api.example.test' };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      pantallaDe(tamano),
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test' } },
      DashboardPeriodo,
      { provide: BudgetsApi, useValue: { budgets: vi.fn(() => of([])) } },
      { provide: PeopleApi, useValue: { debts: api.debts } },
      { provide: ObligationsApi, useValue: { obligations: vi.fn(() => of([])) } },
      {
        provide: FinanceApiClient,
        useValue: { movements: vi.fn(() => of(sinMovimientos)), projectedCalendar: api.projectedCalendar },
      },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: permisos });
  store.organization.set({ id: 'o1', name: 'Personal' });
  store.remoteState.set('ready');
  store.data.update((data) => ({
    ...data,
    accounts: cuentas,
    people: [{ id: 'camilo', name: 'Camilo', owed: 0, owing: 0 }],
  }));
  const fixture = TestBed.createComponent(ResumenComponent);
  fixture.componentRef.setInput('datos', datos);
  fixture.detectChanges();
  const raiz = fixture.nativeElement as HTMLElement;
  const visual = (nombre: string) => raiz.querySelector<HTMLElement>(`[data-visual=${nombre}]`);
  const asentar = async () => {
    await estabilizar();
    fixture.detectChanges();
  };
  return { fixture, raiz, visual, asentar, api };
}

const visa: Account = { id: 'v', name: 'Visa Oro', type: 'credit', currency: 'COP', openingBalance: -7000, dueDay: 15 };

describe('ResumenComponent', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('con todos los permisos muestra exactamente siete visuales en orden', async () => {
    const { raiz, asentar } = montar(TODOS);
    await asentar();

    expect([...raiz.querySelectorAll('[data-visual]')].map((nodo) => nodo.getAttribute('data-visual'))).toEqual([
      'indicadores',
      'flujo',
      'categorias',
      'tarjetas',
      'presupuestos',
      'deudores',
      'agenda',
    ]);
    expect(raiz.querySelectorAll('fin-indicador')).toHaveLength(4);
  });

  it('sin permisos no muestra visuales ni pide datos de personas o calendario', async () => {
    const { raiz, asentar, api } = montar([]);
    await asentar();

    expect(raiz.querySelectorAll('[data-visual]')).toHaveLength(0);
    expect(api.debts).not.toHaveBeenCalled();
    expect(api.projectedCalendar).not.toHaveBeenCalled();
  });

  it('cada visual respeta su permiso', async () => {
    const { visual, raiz, asentar } = montar([P.dashboard.kpi.ingresos, P.personas.deudas.listar]);
    await asentar();

    expect(raiz.querySelectorAll('[data-visual]')).toHaveLength(2);
    expect(raiz.querySelectorAll('fin-indicador')).toHaveLength(1);
    expect(visual('deudores')).not.toBeNull();
  });

  it('lista las tarjetas por pagar con su deuda y avisa cuando no hay ninguna', async () => {
    const permisos = [P.dashboard.widget.compromisos];
    const conDeuda = montar(permisos, datosDeLaPantalla(), crearApi(), [visa]);
    await conDeuda.asentar();
    expect(conDeuda.visual('tarjetas')?.textContent).toContain('Visa Oro');
    expect(conDeuda.visual('tarjetas')?.textContent).toMatch(/7\.000/);

    const sinDeuda = montar(permisos);
    await sinDeuda.asentar();
    expect(sinDeuda.visual('tarjetas')?.textContent).toContain('No tienes tarjetas con saldo por pagar.');
  });

  it('lista quién me debe con el total', async () => {
    const { visual, asentar } = montar([P.personas.deudas.listar]);
    await asentar();

    expect(visual('deudores')?.textContent).toContain('Camilo');
    expect(visual('deudores')?.textContent).toMatch(/5\.000/);
  });

  it('quién me debe distingue vacío de error y permite reintentar', async () => {
    const vacio = montar([P.personas.deudas.listar], datosDeLaPantalla(), crearApi({ debts: vi.fn(() => of([])) }));
    await vacio.asentar();
    expect(vacio.visual('deudores')?.textContent).toContain('Nadie te debe dinero ahora.');

    const debts = vi.fn(() => throwError(() => new Error('caido')));
    const roto = montar([P.personas.deudas.listar], datosDeLaPantalla(), crearApi({ debts }));
    await roto.asentar();
    const alerta = roto.visual('deudores')?.querySelector('[role=alert]');
    expect(alerta?.textContent).toContain('No se pudo cargar quién te debe.');
    const llamadas = debts.mock.calls.length;
    roto.visual('deudores')?.querySelector('button')?.click();
    await roto.asentar();
    expect(debts.mock.calls.length).toBeGreaterThan(llamadas);
  });

  it('la agenda pide desde hoy y lista los recurrentes y el pago de tarjeta cercano', async () => {
    const permisos = [P.calendario.ver, P.dashboard.widget.compromisos];
    const { visual, asentar, api } = montar(permisos, datosDeLaPantalla(), crearApi(), [
      { ...visa, dueDay: new Date(`${new Date().toISOString().slice(0, 10)}T12:00:00Z`).getUTCDate() },
    ]);
    await asentar();

    expect(api.projectedCalendar.mock.calls[0][0]).toBe(TestBed.inject(AppStore).hoy());
    expect(visual('agenda')?.textContent).toContain('Arriendo');
    expect(visual('agenda')?.textContent).toContain('Hoy');
  });

  it('la agenda distingue vacío de error', async () => {
    const vacia = montar([P.calendario.ver], datosDeLaPantalla(), crearApi({ projectedCalendar: vi.fn(() => of([])) }));
    await vacia.asentar();
    expect(vacia.visual('agenda')?.textContent).toContain('Nada programado');

    const rota = montar(
      [P.calendario.ver],
      datosDeLaPantalla(),
      crearApi({ projectedCalendar: vi.fn(() => throwError(() => new Error('caido'))) }),
    );
    await rota.asentar();
    expect(rota.visual('agenda')?.querySelector('[role=alert]')).not.toBeNull();
  });

  it('mientras carga el periodo el flujo y las categorías muestran esqueleto y no «vacío»', () => {
    const datos = datosDeLaPantalla({ cargandoPeriodo: signal(true), timeline: signal([]) });
    const { visual } = montar([P.dashboard.widget.flujo, P.dashboard.widget.categorias], datos);

    expect(
      visual('flujo')?.querySelector('[aria-busy=true]') ?? visual('flujo')?.getAttribute('aria-busy'),
    ).toBeTruthy();
    expect(visual('categorias')?.querySelector('fin-skeleton')).not.toBeNull();
  });

  it('agrupa el flujo por semanas del mes con el saldo acumulado', () => {
    const { fixture } = montar([P.dashboard.widget.flujo]);

    const tramos = fixture.componentInstance.tramos();
    expect(tramos.map((tramo) => tramo.saldo)).toEqual([1100, 600]);
  });

  it('sin base de comparación los indicadores no inventan un porcentaje', () => {
    const datos = datosDeLaPantalla({ historial: signal([punto(1200, 600)]) });
    const { fixture } = montar([P.dashboard.kpi.ingresos], datos);

    expect(fixture.componentInstance.cambioDeIngresos()).toBeNull();
    expect(fixture.componentInstance.tasaDeAhorro()).toBe(50);
  });

  describe('composición por modo', () => {
    const rotulos = (raiz: HTMLElement) =>
      [...raiz.querySelectorAll('fin-indicador')].map((nodo) => nodo.textContent ?? '');

    it('en escritorio muestra el saldo disponible y fija la tasa de ahorro como pista del neto', async () => {
      const { raiz, asentar } = montar(TODOS, datosDeLaPantalla(), crearApi(), [], 'expandido');
      await asentar();
      const textos = rotulos(raiz);
      expect(textos).toHaveLength(4);
      expect(textos[0]).toContain('Saldo disponible');
      expect(textos.join(' ')).toContain('Tasa de ahorro: 50 %');
      expect(raiz.querySelector('fin-indicador')?.getAttribute('data-disposicion')).toBe('horizontal');
      expect(raiz.querySelector('fin-panel-derecho')).toBeNull();
    });

    it.each<TamanoDePantalla>(['compacto', 'medio'])(
      'en %s apila los indicadores y deja el saldo a la tarjeta destacada',
      async (tamano) => {
        const { raiz, asentar } = montar(TODOS, datosDeLaPantalla(), crearApi(), [], tamano);
        await asentar();
        const textos = rotulos(raiz);
        expect(textos).toHaveLength(4);
        expect(textos.join(' ')).not.toContain('Saldo disponible');
        expect(textos.join(' ')).toContain('Tasa de ahorro');
        expect(raiz.querySelector('fin-indicador')?.getAttribute('data-disposicion')).toBe('apilada');
      },
    );

    it('en ultra mueve cuentas, próximos pagos y presupuestos al panel derecho', async () => {
      const { raiz, asentar } = montar(TODOS, datosDeLaPantalla(), crearApi(), [], 'ultra');
      await asentar();
      const panel = raiz.querySelector('fin-panel-derecho')!;
      expect(panel).not.toBeNull();
      const enPanel = [...panel.querySelectorAll('[data-visual]')].map((nodo) => nodo.getAttribute('data-visual'));
      expect(enPanel).toEqual(['cuentas', 'agenda', 'presupuestos']);
      const fueraDelPanel = [...raiz.querySelectorAll('[data-visual]')]
        .filter((nodo) => !panel.contains(nodo))
        .map((nodo) => nodo.getAttribute('data-visual'));
      expect(fueraDelPanel).toEqual(['indicadores', 'flujo', 'categorias', 'tarjetas', 'deudores']);
    });

    it('sin permiso de agenda ni de presupuestos el panel no los muestra', async () => {
      const { raiz, asentar } = montar(
        [P.dashboard.kpi.ingresos, P.cuentas.ver],
        datosDeLaPantalla(),
        crearApi(),
        [],
        'ultra',
      );
      await asentar();
      const panel = raiz.querySelector('fin-panel-derecho')!;
      expect([...panel.querySelectorAll('[data-visual]')].map((nodo) => nodo.getAttribute('data-visual'))).toEqual([
        'cuentas',
      ]);
    });
  });
});
