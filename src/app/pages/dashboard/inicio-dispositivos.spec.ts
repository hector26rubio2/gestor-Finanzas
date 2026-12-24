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
import { todayIso } from '@core/utils';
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

  it('móvil: saldo, cuatro indicadores, chip de periodo, carrusel de gráficas y recientes por día', async () => {
    const { raiz } = await montar('compacto');
    expect(ranura(raiz, 'inicio-movil')).not.toBeNull();
    expect(raiz.querySelector('fin-tarjeta-destacada')).not.toBeNull();
    expect(raiz.querySelectorAll('[data-visual=indicadores] fin-indicador')).toHaveLength(4);
    expect(raiz.querySelector('fin-selector-periodo')).not.toBeNull();
    const grafica = ranura(raiz, 'carrusel-graficas')!;
    const saldo = raiz.querySelector('fin-tarjeta-destacada')!;
    const indicadores = raiz.querySelector('[data-slot=resumen-movil] > [data-visual=indicadores]')!;
    expect(saldo.compareDocumentPosition(grafica) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(indicadores.compareDocumentPosition(grafica) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const tarjetas = raiz.querySelector('[data-visual=tarjetas]')!;
    expect(tarjetas.compareDocumentPosition(grafica) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(ranura(raiz, 'recientes-lista')).not.toBeNull();
    expect(raiz.querySelector('fin-filter-panel')).toBeNull();
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('móvil: una sola fila con chip de periodo, vista Resumen/Explorar/Estadística y filtros', async () => {
    const { raiz } = await montar('compacto');
    const barra = ranura(raiz, 'barra-periodo')!;
    expect(barra.querySelector('fin-selector-periodo')).not.toBeNull();
    expect(barra.querySelector('[data-slot="selector-periodo-anterior"]')).toBeNull();
    expect(barra.querySelector('[data-slot="selector-periodo-siguiente"]')).toBeNull();
    const vista = barra.querySelector('[data-slot="barra-movil"]')!;
    const filtro = barra.querySelector('[data-slot="abrir-filtros"]')!;
    expect(filtro.compareDocumentPosition(vista) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(vista.classList.contains('w-full')).toBe(true);
    expect(vista.querySelectorAll('button[aria-pressed]')).toHaveLength(3);
    expect(vista.textContent).toContain('Estadística');
    expect(vista.className).toContain('bg-muted');
    expect(vista.className).not.toContain('border-');
    vista
      .querySelectorAll('button')
      .forEach((boton) => expect(boton.className).not.toContain('aria-pressed:bg-primary'));
    expect(raiz.querySelector('fin-segmented')).toBeNull();
    const filtros = barra.querySelector<HTMLElement>('[data-slot="abrir-filtros"]')!;
    expect(filtros.className).toContain('size-11');
    expect(filtros.getAttribute('aria-label')).toBeTruthy();
  });

  it('móvil: los indicadores llevan la pista del periodo y los recientes son una lista plana por día', async () => {
    const { raiz } = await montar('compacto', TODOS, '', true);
    expect(raiz.querySelectorAll('[data-visual=indicadores] [data-slot="pista-del-indicador"]')).toHaveLength(4);
    const lista = ranura(raiz, 'recientes-lista')!;
    expect(lista.querySelector('[data-slot="encabezado-seccion"] [data-slot="accion-de-seccion"]')).not.toBeNull();
    expect(lista.querySelectorAll('[data-slot="grupo-de-dia"]').length).toBeGreaterThan(0);
    expect(lista.querySelector('.border-border.bg-card')).toBeNull();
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

  it('tableta: botones de texto y filtros usan rounded-lg y recientes tiene más ancho', async () => {
    const { raiz } = await montar('medio');
    const botones = [...raiz.querySelectorAll<HTMLElement>('button[class*="rounded-"]')].filter((b) =>
      (b.textContent ?? '').trim(),
    );
    expect(botones.length).toBeGreaterThan(0);
    for (const boton of botones) {
      if (boton.querySelector('span.rounded-full') || boton.closest('fin-selector-periodo')) continue;
      expect(boton.className).not.toContain('rounded-full');
    }
    expect(ranura(raiz, 'tablero-vertical')).not.toBeNull();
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

  it('tableta vertical: saludo y saldo comparten cabecera y los complementos van en carrusel', async () => {
    const { raiz } = await montar('medio');
    expect(ranura(raiz, 'inicio-tableta')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="resumen-tableta"]')?.getAttribute('data-orientacion')).toBe('vertical');
    expect(ranura(raiz, 'tablero-vertical')).not.toBeNull();
    expect(ranura(raiz, 'tablero-horizontal')).toBeNull();
    expect(ranura(raiz, 'saldo-tableta')).not.toBeNull();
    expect(raiz.querySelectorAll('[data-slot="indicadores-tableta"] li')).toHaveLength(4);
    expect(raiz.querySelector('fin-indicador')).toBeNull();
    expect(ranura(raiz, 'carrusel-graficas')).toBeNull();
    expect(ranura(raiz, 'recientes-lista')).toBeNull();
    expect(ranura(raiz, 'cabecera-saldo-tableta')?.querySelector('h1 + fin-inicio-tableta-saldo')).not.toBeNull();
    expect(ranura(raiz, 'carrusel-lateral-tableta')?.querySelector('[data-slot=proximos-tableta]')).not.toBeNull();
    expect(visuales(raiz)).toEqual(
      expect.arrayContaining(['indicadores', 'flujo', 'categorias', 'tarjetas', 'presupuestos', 'deudores', 'agenda']),
    );
  });

  it.each<[TamanoDePantalla, boolean]>([
    ['amplio', false],
    ['medio', true],
  ])('tableta horizontal (%s, apaisado=%s): carruseles separados y tabla a todo el ancho', async (tamano, apaisado) => {
    const { raiz } = await montar(tamano, TODOS, '', true, apaisado);
    expect(ranura(raiz, 'tablero-horizontal')).not.toBeNull();
    expect(ranura(raiz, 'tablero-vertical')).toBeNull();
    const principal = ranura(raiz, 'columna-principal')!;
    const lateral = ranura(raiz, 'columna-lateral')!;
    expect(ranura(raiz, 'carrusel-gastos-tableta')).not.toBeNull();
    expect(ranura(raiz, 'carrusel-lateral-tableta')).not.toBeNull();
    expect(principal.querySelector('[data-slot="saldo-tableta"]')).not.toBeNull();
    expect(principal.querySelector('[data-visual="flujo"]')).not.toBeNull();
    expect(principal.querySelector('[role="table"]')).toBeNull();
    expect(
      ranura(raiz, 'tablero-horizontal')?.querySelector(':scope > fin-inicio-tableta-recientes [role=table]'),
    ).not.toBeNull();
    expect(lateral.querySelectorAll('[data-slot="indicadores-tableta"] li')).toHaveLength(4);
    expect(lateral.querySelector('[data-visual="presupuestos"]')).not.toBeNull();
    expect(lateral.querySelector('[data-visual="agenda"]')).not.toBeNull();
    expect(lateral.querySelector('[data-visual="deudores"]')).not.toBeNull();
    const gastos = ranura(raiz, 'carrusel-gastos-tableta')!;
    expect([...gastos.querySelectorAll('[data-visual]')].map((el) => el.getAttribute('data-visual'))).toEqual([
      'flujo',
      'tendencia',
      'categorias',
    ]);
  });

  it('tableta horizontal: la tabla permite plegar y volver a abrir un día', async () => {
    const { raiz, fixture } = await montar('amplio', TODOS, '', true);
    const cabeceras = raiz.querySelectorAll('[data-slot="tabla-de-recientes"] [role="columnheader"]');
    expect(cabeceras).toHaveLength(4);
    const boton = raiz.querySelector<HTMLButtonElement>('[data-slot=plegar-dia-tableta]')!;
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    boton.click();
    fixture.detectChanges();
    expect(boton.getAttribute('aria-expanded')).toBe('false');
    expect(raiz.querySelectorAll('[data-slot=fila-de-reciente]')).toHaveLength(0);
    boton.click();
    fixture.detectChanges();
    expect(raiz.querySelectorAll('[data-slot=fila-de-reciente]').length).toBeGreaterThan(0);
  });

  it('tableta vertical: los recientes son una tabla de dos columnas', async () => {
    const { raiz, fixture } = await montar('medio', TODOS, '', true);
    const abrir = raiz.querySelector<HTMLButtonElement>('[data-slot=plegar-recientes-tableta]')!;
    expect(abrir.getAttribute('aria-expanded')).toBe('false');
    abrir.click();
    fixture.detectChanges();
    expect(raiz.querySelectorAll('[data-slot="tabla-de-recientes"] [role="columnheader"]')).toHaveLength(2);
  });

  it('escritorio: cinco indicadores, análisis y detalles de Ultrawide, con tabla densa', async () => {
    const { raiz } = await montar('expandido');
    expect(ranura(raiz, 'inicio-escritorio')).not.toBeNull();
    expect(raiz.querySelectorAll('[data-visual=indicadores] fin-indicador')).toHaveLength(5);
    expect(raiz.querySelector('fin-indicador')?.getAttribute('data-disposicion')).toBe('horizontal');
    expect(raiz.querySelectorAll('fin-indicador[data-compacto]')).toHaveLength(5);
    expect(ranura(raiz, 'recientes-tarjeta')).not.toBeNull();
    expect(ranura(raiz, 'barra-herramientas')).not.toBeNull();
    expect(ranura(raiz, 'carrusel-resumen-escritorio')).not.toBeNull();
    const lateral = raiz.querySelector<HTMLElement>('[data-slot=panel-derecho]')!;
    expect(visuales(lateral)).toEqual(['tarjetas', 'cuentas', 'agenda', 'presupuestos', 'deudores']);
    expect(visuales(raiz)).toEqual([
      'indicadores',
      'flujo',
      'categorias',
      'tendencia',
      'tarjetas',
      'cuentas',
      'agenda',
      'presupuestos',
      'deudores',
    ]);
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

  it('ultra: cuentas, próximos pagos y presupuestos van al panel derecho', async () => {
    const { raiz } = await montar('ultra');
    expect(ranura(raiz, 'inicio-ultra')).not.toBeNull();
    const panel = raiz.querySelector('fin-panel-derecho')!;
    expect(panel).not.toBeNull();
    expect([...panel.querySelectorAll('[data-visual]')].map((nodo) => nodo.getAttribute('data-visual'))).toEqual([
      'cuentas',
      'agenda',
      'presupuestos',
    ]);
    expect(raiz.querySelectorAll('[data-visual=indicadores] fin-indicador')).toHaveLength(5);
    expect(raiz.querySelector('[data-visual=tendencia]')).not.toBeNull();
  });

  it('sin permisos no muestra visuales de resumen', async () => {
    const { raiz } = await montar('expandido', [P.dashboard.ver]);
    expect(visuales(raiz)).toEqual([]);
    expect(ranura(raiz, 'sin-acceso')).not.toBeNull();
  });

  it('cada visual respeta su permiso', async () => {
    const { raiz } = await montar('expandido', [P.dashboard.ver, P.dashboard.kpi.ingresos, P.personas.deudas.listar]);
    expect(visuales(raiz)).toEqual(['indicadores', 'deudores']);
    expect(raiz.querySelectorAll('fin-indicador')).toHaveLength(1);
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
