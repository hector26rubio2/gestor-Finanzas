import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BudgetsApi, DashboardsApi, FinanceApiClient, ObligationsApi, PeopleApi } from '@core/api';
import { P } from '@core/modelo';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AppStore, clasificar } from '@core/state';
import type { Account, Movement } from '@core/state';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import { Dispositivo, Pantalla, TamanoDePantalla, dispositivoDe, orientacionDe } from '@ui/pantalla';
import { addDaysToIso, MovementKind, todayIso } from '@core/utils';
import { HeaderActionsService } from '@shared/header-actions.service';
import { DashboardComponent } from './dashboard';
import { esperarDiseno } from './esperar-diseno';

const dinero = (amount: string) => ({ amount, currency: 'COP' });
const sinMovimientos = { items: [], page: 1, size: 100, total: 0, totalPages: 0, hasNext: false };
const cuenta: Account = { id: 'a1', name: 'Ahorros', type: 'savings', currency: 'COP', openingBalance: 0 };

const TODOS = [
  P.dashboard.ver,
  P.dashboard.kpi.ingresos,
  P.dashboard.kpi.gastos,
  P.dashboard.kpi.balance,
  P.dashboard.widget.flujo,
  P.dashboard.widget.categorias,
  P.dashboard.widget.tendencia,
  P.dashboard.widget.orden.editar,
  P.dashboard.widget.compromisos,
  P.dashboard.tabla.ver,
  P.dashboard.detalle.ver,
  P.movimientos.ver,
  P.cuentas.ver,
  P.cuentas.categorias.listar,
  P.personas.deudas.listar,
  P.calendario.ver,
];

const TODOS_LOS_VISUALES = [
  'agenda',
  'categorias',
  'deudores',
  'flujo',
  'indicadores',
  'presupuestos',
  'tarjetas',
  'tendencia',
];

const movimiento = (id: string, cambios: Partial<Movement> = {}): Movement => ({
  id,
  date: todayIso(),
  description: `Mov ${id}`,
  accountId: 'a1',
  category: 'Mercado',
  kind: 'expense',
  amount: -1000,
  status: 'confirmed',
  ...cambios,
});

async function montar(
  tamano: TamanoDePantalla,
  permisos: string[] = TODOS,
  vista = '',
  conRecientes = false,
  apaisado = false,
) {
  window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'https://api.example.test' };
  TestBed.resetTestingModule();
  const parametros = vista ? { vista } : {};
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: DashboardsApi, useValue: { lista: () => of([]) } },
      {
        provide: Pantalla,
        useValue: {
          tamano: signal(tamano),
          dispositivo: signal<Dispositivo>(dispositivoDe(tamano)),
          orientacion: signal(orientacionDe(tamano, apaisado)),
        },
      },
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test' } },
      {
        provide: ActivatedRoute,
        useValue: {
          snapshot: { queryParamMap: convertToParamMap(parametros) },
          queryParamMap: of(convertToParamMap(parametros)),
        },
      },
      { provide: BudgetsApi, useValue: { budgets: vi.fn(() => of([])) } },
      { provide: PeopleApi, useValue: { debts: vi.fn(() => of([])) } },
      { provide: ObligationsApi, useValue: { obligations: vi.fn(() => of([])) } },
      {
        provide: FinanceApiClient,
        useValue: {
          movements: vi.fn(() =>
            of(
              conRecientes
                ? {
                    ...sinMovimientos,
                    total: 1,
                    totalPages: 1,
                    items: [
                      {
                        id: 'a',
                        date: todayIso(),
                        description: 'Mercado',
                        kind: 2,
                        effect: 2,
                        flow: 2,
                        links: { account: 'a1' },
                        linkNames: {},
                        amount: { base: dinero('1000'), original: dinero('1000'), rate: '1' },
                      },
                    ],
                  }
                : sinMovimientos,
            ),
          ),
          projectedCalendar: vi.fn(() => of([])),
          saveDashboardLayout: vi.fn(() => of(null)),
          dashboard: vi.fn(() =>
            of({
              period: {
                income: dinero('1200'),
                expense: dinero('600'),
                net: dinero('600'),
                period: { start: '2026-10-01', end: '2026-10-31' },
              },
              accounts: [],
              cards: [],
              topCategories: [],
              series: [],
              asOf: '2026-10-31',
            }),
          ),
        },
      },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: permisos });
  store.organization.set({ id: 'o1', name: 'Personal' });
  store.remoteState.set('ready');
  store.data.update((datos) => ({
    ...datos,
    accounts: [cuenta],
    movements: [movimiento('a'), movimiento('b', { kind: 'income', amount: 500 })],
  }));
  const fixture = TestBed.createComponent(DashboardComponent);
  await esperarDiseno(fixture);
  const raiz = fixture.nativeElement as HTMLElement;
  return { fixture, raiz, fachada: fixture.componentInstance.fachada };
}

const ranura = (raiz: HTMLElement, nombre: string) => raiz.querySelector(`[data-slot="${nombre}"]`);
const visuales = (raiz: HTMLElement) =>
  [...raiz.querySelectorAll('[data-visual]')].map((nodo) => nodo.getAttribute('data-visual'));

describe('Inicio por dispositivo', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('clasifica el importe según el efecto económico', () => {
    expect(clasificar(movimiento('a')).tono).toBe('gasto');
    expect(clasificar(movimiento('b', { kind: 'income', amount: 500 })).tono).toBe('ingreso');
    expect(clasificar(movimiento('c', { kind: 'payment' })).tono).toBe('neutro');
  });

  it('móvil: saldo, tarjetas por pagar, cuatro cifras, flujo y últimos movimientos, en ese orden', async () => {
    const { raiz } = await montar('compacto');
    expect(ranura(raiz, 'inicio-movil')).not.toBeNull();
    expect(raiz.querySelectorAll('[data-visual=indicadores] [data-indicador]')).toHaveLength(4);
    const orden = [
      raiz.querySelector('fin-tarjeta-destacada'),
      raiz.querySelector('[data-visual=tarjetas]'),
      raiz.querySelector('[data-visual=indicadores]'),
      raiz.querySelector('[data-visual=flujo]'),
      ranura(raiz, 'recientes-lista'),
    ];
    for (const [indice, nodo] of orden.slice(1).entries())
      expect(orden[indice]!.compareDocumentPosition(nodo!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('móvil: pestañas a todo el ancho y debajo periodo y filtros', async () => {
    const { raiz } = await montar('compacto');
    expect(ranura(raiz, 'barra-movil')!.querySelectorAll('[role=tab]')).toHaveLength(3);
    const barra = ranura(raiz, 'barra-periodo')!;
    expect(barra.querySelector('fin-selector-periodo')).not.toBeNull();
    expect(barra.querySelector('[data-slot="selector-periodo-anterior"]')).toBeNull();
    const filtros = barra.querySelector<HTMLElement>('[data-slot="abrir-filtros"]')!;
    expect(filtros.className).toContain('h-11');
    expect(filtros.textContent?.trim()).toBeTruthy();
  });

  it('móvil: recientes con ícono por clase, subtítulo con cuenta y monto con signo', async () => {
    const { raiz } = await montar('compacto', TODOS, '', true);
    const filas = [
      ...raiz.querySelectorAll<HTMLElement>('[data-slot="recientes-lista"] [data-slot="fila-clasificada"]'),
    ];
    expect(filas.length).toBeGreaterThan(0);
    expect(raiz.querySelector('[data-slot="recientes-lista"] fin-fila-movimiento')).toBeNull();
    for (const fila of filas) {
      expect(fila.querySelector('[data-clase]')).not.toBeNull();
      expect(fila.querySelector('.tabular-nums')!.textContent).toMatch(/[+−]/);
    }
  });

  it('la agenda cobra la cuota del mes de la tarjeta, no toda la deuda', async () => {
    const { fixture, fachada } = await montar('compacto', TODOS, '', true);
    const store = TestBed.inject(AppStore);
    const compra = movimiento('a', { accountId: 't1', amount: -300_000, installmentTotal: 3 });
    const api = TestBed.inject(FinanceApiClient);
    vi.mocked(api.movements).mockReturnValue(
      of({
        ...sinMovimientos,
        total: 1,
        totalPages: 1,
        items: [
          {
            id: 'a',
            date: compra.date,
            description: 'Televisor',
            kind: MovementKind.cardPurchase,
            effect: 2,
            flow: 0,
            links: { card: 't1' },
            linkNames: {},
            amount: { base: dinero('300000'), original: dinero('300000'), rate: '1' },
            installments: 3,
            paidInstallments: 0,
          },
        ],
      }) as never,
    );
    store.data.update((datos) => ({
      ...datos,
      accounts: [
        {
          id: 't1',
          name: 'Visa',
          type: 'credit',
          currency: 'COP',
          openingBalance: 0,
          limit: 5_000_000,
          dueDay: Number(addDaysToIso(todayIso(), 3).slice(8)),
          annualRate: 0,
        },
      ],
      movements: [compra],
    }));
    fixture.detectChanges();
    await fixture.whenStable();

    const pago = fachada.agenda.entradas().find((entrada) => entrada.compromiso.tipo === 'pago-tarjeta')!;

    expect(pago.compromiso.monto).toBe(100_000);
  });

  it('tableta: Personalizar está junto al selector de tableros en Explorar', async () => {
    const { raiz } = await montar('medio', TODOS, 'tablero');
    const personalizar = raiz.querySelector('[data-slot=personalizar]');
    expect(personalizar).not.toBeNull();
    expect(personalizar?.closest('fin-selector-de-tableros')).not.toBeNull();
  });

  it.each<[TamanoDePantalla, boolean, string]>([
    ['medio', false, 'vertical'],
    ['amplio', false, 'horizontal'],
  ])('tableta %s: Explorar es propio de tableta (%s) sin carrusel ni hoja', async (tamano, apaisado, orientacion) => {
    const { raiz } = await montar(tamano, TODOS, 'tablero', true, apaisado);
    const explorar = ranura(raiz, 'explorar-tableta');
    expect(explorar?.getAttribute('data-orientacion')).toBe(orientacion);
    expect(ranura(raiz, 'explorar-widgets')).not.toBeNull();
    expect(ranura(raiz, 'explorar-lateral')).not.toBeNull();
    expect(ranura(raiz, 'carrusel-tablero')).toBeNull();
    expect(raiz.querySelector('fin-hoja')).toBeNull();
    expect(raiz.querySelector('[data-slot=abrir-filtros]')?.getAttribute('aria-haspopup')).toBe('dialog');
  });

  it('móvil: los filtros y lo secundario van a hojas', async () => {
    const { raiz } = await montar('compacto');
    expect(raiz.querySelector('[data-slot=abrir-filtros]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot=abrir-mas]')).not.toBeNull();
    expect(visuales(raiz)).not.toContain('agenda');
  });

  it('móvil: Explorar usa un carrusel con los widgets del tablero', async () => {
    const { raiz } = await montar('compacto', TODOS, 'tablero');
    expect(ranura(raiz, 'explorar-movil')).not.toBeNull();
    expect(ranura(raiz, 'carrusel-tablero')).not.toBeNull();
    expect(raiz.querySelector('fin-kpi-strip')).not.toBeNull();
  });

  it('móvil: en Explorar el botón de personalizar va a la cabecera y no hay fila propia', async () => {
    const { fixture, raiz } = await montar('compacto', TODOS, 'tablero');
    const accion = TestBed.inject(HeaderActionsService).accionMovil();
    expect(accion?.tour).toBe('dashboard-personalizar');
    expect(raiz.querySelector('[data-tour=dashboard-personalizar]')).toBeNull();
    fixture.destroy();
    expect(TestBed.inject(HeaderActionsService).accionMovil()).toBeNull();
  });

  it('móvil: en Resumen no hay acción de personalizar en la cabecera', async () => {
    await montar('compacto');
    expect(TestBed.inject(HeaderActionsService).accionMovil()).toBeNull();
  });

  it('tableta vertical: saldo, cuatro cifras, flujo y complementos a la vista sin carrusel', async () => {
    const { raiz } = await montar('medio', TODOS, '', true);
    expect(ranura(raiz, 'tablero-vertical')).not.toBeNull();
    expect(ranura(raiz, 'tablero-horizontal')).toBeNull();
    expect(raiz.querySelectorAll('[data-visual=indicadores] [data-indicador]')).toHaveLength(4);
    expect(ranura(raiz, 'recientes-lista')).not.toBeNull();
    expect(raiz.querySelector('fin-carrusel-paginas')).toBeNull();
    expect(visuales(raiz).sort()).toEqual(TODOS_LOS_VISUALES);
  });

  it.each<[TamanoDePantalla, boolean]>([
    ['amplio', false],
    ['medio', true],
  ])(
    'tableta horizontal (%s, apaisado=%s): lo principal a la izquierda y el contexto al lado',
    async (tamano, apaisado) => {
      const { raiz } = await montar(tamano, TODOS, '', true, apaisado);
      expect(ranura(raiz, 'tablero-vertical')).toBeNull();
      const principal = ranura(raiz, 'columna-principal') as HTMLElement;
      expect(principal.querySelector('fin-tarjeta-destacada')).not.toBeNull();
      expect(ranura(principal, 'tabla-reciente')).not.toBeNull();
      expect(visuales(principal)).toEqual(['indicadores', 'flujo', 'tendencia']);
      expect(visuales(ranura(raiz, 'columna-lateral') as HTMLElement)).toEqual([
        'tarjetas',
        'presupuestos',
        'deudores',
        'categorias',
        'agenda',
      ]);
    },
  );

  it('escritorio: saldo y cifras arriba, tabla y contexto en la columna derecha', async () => {
    const { raiz } = await montar('expandido', TODOS, '', true);
    expect(raiz.querySelectorAll('[data-visual=indicadores] [data-indicador]')).toHaveLength(4);
    expect(raiz.querySelector('fin-tarjeta-destacada')).not.toBeNull();
    expect(ranura(raiz, 'recientes-tarjeta')).not.toBeNull();
    expect(ranura(raiz, 'barra-herramientas')).not.toBeNull();
    expect(raiz.querySelector('fin-carrusel-paginas')).toBeNull();
    expect(visuales(ranura(raiz, 'panel-derecho') as HTMLElement)).toEqual([
      'tarjetas',
      'presupuestos',
      'deudores',
      'cuentas',
      'agenda',
    ]);
    expect(visuales(raiz).sort()).toEqual([...TODOS_LOS_VISUALES, 'cuentas'].sort());
  });

  it('Ultrawide: Estadística es una pestaña propia con supuestos explícitos, no el tablero', async () => {
    const { fixture, fachada } = await montar(
      'ultra',
      [...TODOS, P.dashboard.kpi.balance, P.dashboard.kpi.ingresos, P.graficas.familias.lineas],
      'estadistica',
    );
    const raiz = fixture.nativeElement as HTMLElement;
    expect(fachada.pestana()).toBe('estadistica');
    expect(raiz.querySelector('[data-slot="inicio-estadistica"]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="resumen-ultra"], [data-slot="explorar-ultra"]')).toBeNull();
    const escenario = raiz.querySelector('[data-slot="escenario-estadistico"]')!;
    expect(escenario.querySelectorAll('input[type="number"]')).toHaveLength(0);
    expect(escenario.textContent).toContain('Caja por movimientos registrados');
    const historial = escenario.querySelector('[data-slot="caja-estadistica-History"]')!;
    expect(historial.querySelector('button[aria-pressed="true"]')?.textContent).toContain('3');
    historial.querySelectorAll<HTMLButtonElement>('button')[1].click();
    fixture.detectChanges();
    expect(historial.querySelector('button[aria-pressed="true"]')?.textContent).toContain('6');
  });

  it('no presenta Estadística al faltar el permiso de gastos, incluso desde su URL', async () => {
    const { fixture, fachada } = await montar(
      'ultra',
      TODOS.filter((permiso) => permiso !== P.dashboard.kpi.gastos),
      'estadistica',
    );
    expect(fachada.opcionesDeVista().some((opcion) => opcion.value === 'estadistica')).toBe(false);
    expect(fachada.pestana()).not.toBe('estadistica');
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-slot="inicio-estadistica"]')).toBeNull();
  });

  it('escritorio: las pestañas ofrecen Resumen, Explorar, Estadística, con Personalizar dentro de Explorar', async () => {
    const { fachada } = await montar('expandido');
    expect(fachada.opcionesDePestana().map((opcion) => opcion.value)).toEqual(['resumen', 'tablero', 'estadistica']);
    fachada.elegirPestana('personalizar');
    expect(fachada.pestana()).toBe('tablero');
    expect(fachada.customizing()).toBe(true);
    fachada.elegirPestana('resumen');
    expect(fachada.customizing()).toBe(false);
    expect(fachada.enResumen()).toBe(true);
  });

  it('ultra: todo el resumen a la vista en columnas', async () => {
    const { raiz } = await montar('ultra', TODOS, '', true);
    expect(ranura(raiz, 'inicio-ultra')).not.toBeNull();
    expect(raiz.querySelectorAll('[data-visual=indicadores] [data-indicador]')).toHaveLength(4);
    expect(visuales(raiz).sort()).toEqual([...TODOS_LOS_VISUALES, 'cuentas'].sort());
  });

  it('sin permisos no muestra visuales de resumen', async () => {
    const { raiz } = await montar('expandido', [P.dashboard.ver]);
    expect(visuales(raiz)).toEqual([]);
    expect(ranura(raiz, 'sin-acceso')).not.toBeNull();
  });

  it('cada visual respeta su permiso', async () => {
    const { raiz } = await montar('expandido', [P.dashboard.ver, P.dashboard.kpi.ingresos, P.personas.deudas.listar]);
    expect(visuales(raiz)).toEqual(['indicadores', 'deudores']);
    expect(raiz.querySelectorAll('[data-indicador]')).toHaveLength(1);
  });

  it('el chip de periodo conserva la escala del tablero', async () => {
    const { fachada } = await montar('compacto');
    fachada.cambiarSeleccionDePeriodo({ granularidad: 'semana', desde: '2026-10-05', hasta: '2026-10-11' });
    expect(fachada.scale()).toBe('week');
    expect(fachada.anchor()).toBe('2026-10-05');
    fachada.cambiarSeleccionDePeriodo({ granularidad: 'rango', desde: '2026-10-01', hasta: '2026-10-20' });
    expect(fachada.scale()).toBe('week');
    expect(fachada.seleccionDePeriodo().granularidad).toBe('semana');
  });
});
