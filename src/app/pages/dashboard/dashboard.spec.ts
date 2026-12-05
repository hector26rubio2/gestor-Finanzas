import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiDashboard, BudgetsApi, FinanceApiClient } from '@core/api';
import { P, RUNTIME_CONFIG } from '@core/session';
import { AppStore } from '@core/state';
import { DashboardLayoutService } from '@shared/tablero/dashboard-layout.service';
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

  function montar(api: Partial<FinanceApiClient> = {}, parametros: Record<string, string> = {}) {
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
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap(parametros) },
            queryParamMap: of(convertToParamMap(parametros)),
          },
        },
        { provide: FinanceApiClient, useValue: { dashboard: vi.fn(() => of(dashboard)), ...api } },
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

  it('«Ver todos» abre Movimientos con el periodo que se está viendo', async () => {
    const fixture = montar();
    TestBed.inject(AppStore).user.set({
      ...USUARIO_DE_PRUEBA,
      capabilities: [P.dashboard.ver, P.dashboard.tabla.ver, P.movimientos.ver],
    });
    TestBed.inject(AppStore).remoteState.set('ready');
    const componente = fixture.componentInstance;
    componente.periodo.scale.set('month');
    componente.periodo.anchor.set('2026-03-18');
    fixture.detectChanges();
    await fixture.whenStable();

    const enlace = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('a[href^="/movements"]');
    expect(enlace?.getAttribute('href')).toBe('/movements?periodo=2026-03');

    componente.periodo.scale.set('year');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('a[href^="/movements"]')?.getAttribute('href')).toBe(
      '/movements?periodo=2026',
    );
  });

  it('«Ver todos» conserva el filtro de cuenta del tablero', async () => {
    const fixture = montar();
    TestBed.inject(AppStore).user.set({
      ...USUARIO_DE_PRUEBA,
      capabilities: [P.dashboard.ver, P.dashboard.tabla.ver, P.movimientos.ver],
    });
    TestBed.inject(AppStore).remoteState.set('ready');
    const componente = fixture.componentInstance;
    componente.periodo.scale.set('month');
    componente.periodo.anchor.set('2026-03-18');
    componente.datos.accountId.set('banco');
    fixture.detectChanges();
    await fixture.whenStable();

    const enlace = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('a[href^="/movements"]');
    expect(enlace?.getAttribute('href')).toBe('/movements?periodo=2026-03&cuenta=banco');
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

  describe('vistas Resumen y Explorar', () => {
    const sinMovimientos = { items: [], page: 1, size: 100, total: 0, totalPages: 0, hasNext: false };
    const permisos = [P.dashboard.ver, P.dashboard.tabla.ver, P.dashboard.kpi.gastos, P.dashboard.widget.flujo];

    function montarListo(parametros: Record<string, string> = {}, capacidades: string[] = permisos) {
      const api = { dashboard: vi.fn(() => of(dashboard)), movements: vi.fn(() => of(sinMovimientos)) };
      const fixture = montar(api as Partial<FinanceApiClient>, parametros);
      const store = TestBed.inject(AppStore);
      store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: capacidades });
      store.remoteState.set('ready');
      return { api, fixture, raiz: fixture.nativeElement as HTMLElement };
    }

    const desdeDeLasLlamadas = (api: { dashboard: { mock: { calls: unknown[][] } } }) =>
      api.dashboard.mock.calls.map((llamada) => llamada[0] as string);

    it('abre en Resumen por defecto, sin la galería', async () => {
      const { fixture, raiz } = montarListo();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(fixture.componentInstance.vista()).toBe('resumen');
      expect(raiz.querySelector('fin-resumen')).not.toBeNull();
      expect(raiz.querySelector('fin-flow-item')).toBeNull();
      expect(raiz.querySelector('fin-kpi-strip')).toBeNull();
    });

    it('un enlace a un tablero guardado abre Explorar', async () => {
      const { fixture, raiz } = montarListo({ tablero: 'abc' });
      fixture.detectChanges();
      await fixture.whenStable();

      expect(fixture.componentInstance.vista()).toBe('tablero');
      expect(raiz.querySelector('fin-resumen')).toBeNull();
    });

    it('sin ningún visual de resumen permitido abre Explorar', async () => {
      const { fixture } = montarListo({}, [P.dashboard.ver, P.dashboard.tabla.ver]);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(fixture.componentInstance.vista()).toBe('tablero');
    });

    it('ignora una vista desconocida', async () => {
      const { fixture } = montarListo();
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.cambiarVista('otra');

      expect(fixture.componentInstance.vista()).toBe('resumen');
    });

    it('pide el año anterior solo al abrir Explorar, donde están los comparativos', async () => {
      const { api, fixture, raiz } = montarListo();
      fixture.detectChanges();
      await fixture.whenStable();
      const anioAnterior = fixture.componentInstance.periodo.rangoDelAnioAnterior().start;
      expect(desdeDeLasLlamadas(api)).not.toContain(anioAnterior);

      fixture.componentInstance.cambiarVista('tablero');
      fixture.detectChanges();
      await fixture.whenStable();

      expect(desdeDeLasLlamadas(api)).toContain(anioAnterior);
      expect(raiz.querySelector('fin-comparativos')).not.toBeNull();
    });

    it('un diseño guardado no se reescribe al pasar por Resumen y sigue aplicado en Explorar', async () => {
      const guardado = JSON.stringify({
        version: 2,
        widgets: [{ id: 'categories', cols: 12, height: 420 }],
        kpis: [],
        hidden: ['trend'],
      });
      const { fixture } = montarListo({}, [...permisos, P.dashboard.widget.categorias, P.dashboard.widget.tendencia]);
      const diseno = TestBed.inject(DashboardLayoutService);
      TestBed.tick();
      diseno.usarDiseno({ tipo: 'compartido', id: 'abc' }, guardado);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(diseno.disenoActualJson()).toBe(guardado);

      fixture.componentInstance.cambiarVista('tablero');
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.componentInstance.cambiarVista('resumen');
      fixture.detectChanges();
      await fixture.whenStable();

      expect(diseno.disenoActualJson()).toBe(guardado);
      expect(diseno.widgetFlow()[0]).toMatchObject({ id: 'categories', cols: 12, height: 420 });
      expect(diseno.hiddenWidgets()).toEqual(['trend']);
    });
  });
});
