import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiDashboard, BudgetsApi, FinanceApiClient } from '@core/api';
import { P, RUNTIME_CONFIG } from '@core/session';
import { AppStore } from '@core/state';
import { DashboardComponent } from './dashboard';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';

describe('DashboardComponent y las cifras del servidor', () => {
  const dinero = (amount: string) => ({ amount, currency: 'COP' });
  const dashboard: ApiDashboard = {
    period: {
      income: dinero('9000000'),
      expense: dinero('3500000'),
      net: dinero('5500000'),
      period: { start: '2026-08-01', end: '2026-08-31' },
    },
    accounts: [],
    cards: [],
    topCategories: [],
    series: [
      { date: '2026-08-01', income: dinero('6000000'), expense: dinero('2000000'), net: dinero('4000000') },
      { date: '2026-08-02', income: dinero('3000000'), expense: dinero('1500000'), net: dinero('1500000') },
    ],
    asOf: '2026-08-31',
  };

  function montar(api: Partial<FinanceApiClient> = {}) {
    window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'https://api.example.test' };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: RUNTIME_CONFIG,
          useValue: { apiBaseUrl: 'https://api.example.test' },
        },
        { provide: BudgetsApi, useValue: { budgets: () => of([]) } },
        { provide: FinanceApiClient, useValue: { dashboard: vi.fn(() => of(dashboard)), saveDashboardLayout: vi.fn(() => of(null)), ...api } },
      ],
    });
    const store = TestBed.inject(AppStore);
    store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [P.dashboard.ver, P.dashboard.tabla.ver] });
    return TestBed.createComponent(DashboardComponent);
  }

  beforeEach(() => TestBed.resetTestingModule());

  it('pide el dashboard al servidor con el rango del periodo activo', async () => {
    const api = { dashboard: vi.fn(() => of(dashboard)) };
    const fixture = montar(api as Partial<FinanceApiClient>);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(api.dashboard).toHaveBeenCalled();
    const [desde, hasta] = api.dashboard.mock.calls[0] as unknown as [string, string];
    expect(desde).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(hasta).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('un filtro local devuelve el cálculo a la pantalla, porque el servidor no lo conoce', async () => {
    const fixture = montar();
    fixture.detectChanges();
    await fixture.whenStable();
    const componente = fixture.componentInstance;

    componente.datos.remote.set(dashboard);
    componente.accountId.set('cuenta-1');
    fixture.detectChanges();

    expect(componente.income()).not.toBe(9000000);
  });

  describe('vista Resumen', () => {
    const sinMovimientos = { items: [], page: 1, size: 100, total: 0, totalPages: 0, hasNext: false };

    function montarListo() {
      const api = { dashboard: vi.fn(() => of(dashboard)), movements: vi.fn(() => of(sinMovimientos)) };
      const fixture = montar(api as Partial<FinanceApiClient>);
      TestBed.inject(AppStore).remoteState.set('ready');
      return { api, fixture };
    }

    const desdeDeLasLlamadas = (api: { dashboard: { mock: { calls: unknown[][] } } }) =>
      api.dashboard.mock.calls.map((llamada) => llamada[0] as string);

    it('no pide el año anterior mientras se ve el tablero', async () => {
      const { api, fixture } = montarListo();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(desdeDeLasLlamadas(api)).not.toContain(fixture.componentInstance.periodo.rangoDelAnioAnterior().start);
    });

    it('pide el año anterior solo al abrir el resumen', async () => {
      const { api, fixture } = montarListo();
      fixture.detectChanges();
      await fixture.whenStable();
      const antes = api.dashboard.mock.calls.length;

      fixture.componentInstance.cambiarVista('resumen');
      fixture.detectChanges();
      await fixture.whenStable();

      expect(api.dashboard.mock.calls.length).toBeGreaterThan(antes);
      expect(desdeDeLasLlamadas(api)).toContain(fixture.componentInstance.periodo.rangoDelAnioAnterior().start);
    });

    it('ignora una vista desconocida y muestra el resumen en lugar de la cuadrícula', async () => {
      const { fixture } = montarListo();
      fixture.detectChanges();
      await fixture.whenStable();
      const componente = fixture.componentInstance;

      componente.cambiarVista('otra');
      expect(componente.vista()).toBe('tablero');

      componente.cambiarVista('resumen');
      fixture.detectChanges();
      const raiz = fixture.nativeElement as HTMLElement;
      expect(raiz.querySelector('fin-resumen')).not.toBeNull();
      expect(raiz.querySelector('fin-flow-item')).toBeNull();
    });
  });

  describe('KPI fijos ocultables y estado vacío', () => {
    beforeEach(() => localStorage.clear());

    function montarConKpis(api: Partial<FinanceApiClient> = {}) {
      const fixture = montar(api);
      TestBed.inject(AppStore).user.set({
        ...USUARIO_DE_PRUEBA,
        capabilities: [
          P.dashboard.ver,
          P.dashboard.tabla.ver,
          P.dashboard.kpi.balance,
          P.dashboard.kpi.ingresos,
          P.dashboard.kpi.gastos,
          P.dashboard.kpi.recuento,
          P.dashboard.widget.deshabilitar,
        ],
      });
      return fixture;
    }

    it('un KPI fijo se puede ocultar con el cierre y volver desde el panel de personalizar', async () => {
      const fixture = montarConKpis();
      fixture.detectChanges();
      await fixture.whenStable();
      const componente = fixture.componentInstance;

      expect(componente.fixedKpiVisibles().map((kpi) => kpi.key)).toEqual([
        'balance',
        'ingresos',
        'gastos',
        'recuento',
      ]);

      componente.removeKpi('fixed:balance');
      expect(componente.fixedKpiVisibles().map((kpi) => kpi.key)).toEqual(['ingresos', 'gastos', 'recuento']);
      expect(componente.hiddenFixedKpis().map((kpi) => kpi.key)).toEqual(['balance']);

      componente.layout.showKpi('balance');
      expect(componente.fixedKpiVisibles().map((kpi) => kpi.key)).toContain('balance');
    });

    it('sin movimientos en el periodo el tablero muestra el estado vacío', async () => {
      const sinMovimientos = {
        items: [],
        page: 1,
        size: 100,
        total: 0,
        totalPages: 0,
        hasNext: false,
        nextCursor: null,
      };
      const fixture = montarConKpis({ movements: vi.fn(() => of(sinMovimientos)) });
      TestBed.inject(AppStore).remoteState.set('ready');
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      const raiz = fixture.nativeElement as HTMLElement;

      expect(raiz.querySelector('fin-empty')).not.toBeNull();
      expect(raiz.querySelector('fin-kpi-strip')).toBeNull();
    });
  });
});
