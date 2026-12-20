import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { P } from '@core/modelo';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { CAPABILITIES, AppStore, navigation } from '@core/state';
import { DashboardComponent } from './dashboard';
import { esperarDiseno } from './esperar-diseno';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import { todayIso } from '@core/utils';
import { pantallaDe } from '@testing/pantalla-de-prueba';

function preparar(permisos: readonly string[]) {
  window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      pantallaDe('compacto'),
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      {
        provide: FinanceApiClient,
        useValue: { dashboard: vi.fn(() => of(null)), saveDashboardLayout: vi.fn(() => of(null)) },
      },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [...permisos] });
  store.data.update((datos) => ({
    ...datos,
    accounts: [{ id: 'cuenta-uno', name: 'Nómina', type: 'checking', currency: 'COP', openingBalance: 0 } as never],
    movements: [
      {
        id: 'movimiento-uno',
        date: todayIso(),
        description: 'Mercado',
        accountId: 'cuenta-uno',
        category: 'Mercado',
        kind: 'expense',
        amount: -50000,
        status: 'confirmed',
      } as never,
    ],
  }));
  return store;
}

describe('«ver» es la funcionalidad entera', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('no queda ningún «listar» de pantalla que haya que marcar aparte', () => {
    const codigos = new Set<string>();
    const recorrer = (nodo: unknown): void => {
      if (typeof nodo === 'string') codigos.add(nodo);
      else Object.values(nodo as Record<string, unknown>).forEach(recorrer);
    };
    recorrer(P);

    const partidos = [...codigos]
      .filter((codigo) => codigo.endsWith('.listar'))
      .filter((codigo) => codigos.has(`${codigo.slice(0, -'.listar'.length)}.ver`))
      .sort();

    expect(partidos, `estos permisos siguen partidos en dos: ${partidos.join(', ')}`).toEqual([]);
  });

  it('cada entrada del menú lateral aparece con su permiso y solo con él', () => {
    for (const entrada of navigation) {
      preparar([entrada.capability]);
      const caps = TestBed.inject(CAPABILITIES);
      const visibles = navigation.filter((x) => caps.allows(x.capability)).map((x) => x.path);

      expect(visibles, `«${entrada.label}» no sale en el menú con ${entrada.capability}`).toEqual([entrada.path]);
    }
  });

  it('con «ver dashboard» y un solo KPI se ve ese KPI y no una explicación', async () => {
    preparar([P.dashboard.ver, P.dashboard.kpi.gastos]);
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.componentInstance.fachada.cambiarVista('tablero');
    await esperarDiseno(fixture);

    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('[data-slot="sin-acceso"]')).toBeNull();
    expect(raiz.textContent ?? '').toContain('Gastos');
  });

  it('con «ver dashboard» y solo la tabla se ve la tabla, sin ningún KPI', async () => {
    preparar([P.dashboard.ver, P.dashboard.tabla.ver]);
    const fixture = TestBed.createComponent(DashboardComponent);
    await esperarDiseno(fixture);

    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('[data-slot="sin-acceso"]')).toBeNull();
    expect(raiz.querySelector('[data-slot=recientes]')).not.toBeNull();
    expect(fixture.componentInstance.fachada.algunKpi()).toBe(false);
  });

  it('con «ver dashboard» y una sola gráfica se ve esa gráfica y ninguna más', () => {
    preparar([P.dashboard.ver, P.dashboard.widget.categorias, P.graficas.familias.circulares]);
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.componentInstance.fachada.cambiarVista('tablero');
    fixture.detectChanges();

    const titulos = fixture.componentInstance.fachada.widgets().map((w) => w.title);
    expect(titulos).toEqual(['Gastos por categoría']);
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-slot="sin-acceso"]')).toBeNull();
  });

  it('la gráfica de categorías exige su familia incluso si el widget está concedido', async () => {
    preparar([P.dashboard.ver, P.dashboard.widget.categorias, P.graficas.familias.lineas]);
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.componentInstance.fachada.cambiarVista('tablero');
    await esperarDiseno(fixture);

    expect(fixture.componentInstance.fachada.widgets()).toEqual([]);
    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('fin-flow-item')).toBeNull();
    expect(raiz.textContent).not.toContain('Gastos por categoría');
  });

  it('sin ninguna pieza del panel se explica, en vez de dejarlo en blanco', async () => {
    preparar([P.dashboard.ver]);
    const fixture = TestBed.createComponent(DashboardComponent);
    await esperarDiseno(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('[data-slot="sin-acceso"]')).not.toBeNull();
  });
  it('no abre el editor de Inicio sin familia ni confunde una gráfica denegada con una oculta', () => {
    preparar([P.dashboard.ver, P.dashboard.widget.crear, P.dashboard.widget.categorias]);
    const f = TestBed.createComponent(DashboardComponent).componentInstance.fachada;
    expect(f.puedeCrearWidgetVisible()).toBe(false);
    expect(f.hayGraficasRestringidas()).toBe(true);
    expect(f.hidden()).toEqual([]);
    f.abrirCreadorDeWidget();
    expect(f.widgetCreatorOpen()).toBe(false);
  });

  it('permite abrir el editor de Inicio con una familia y permiso para crear', () => {
    preparar([P.dashboard.ver, P.dashboard.widget.crear, P.graficas.familias.barras]);
    const f = TestBed.createComponent(DashboardComponent).componentInstance.fachada;
    expect(f.puedeCrearWidgetVisible()).toBe(true);
    f.abrirCreadorDeWidget();
    expect(f.widgetCreatorOpen()).toBe(true);
  });
});
