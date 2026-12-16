import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { GuardadosPendientes } from '@core/session/guardados-pendientes';
import { AppStore } from '@core/state';
import { DashboardLayoutService } from './dashboard-layout.service';

const defaults = [
  { id: 'a', cols: 6, height: 360 },
  { id: 'b', cols: 6, height: 360 },
];

describe('diseño del dashboard guardado en el servidor', () => {
  let save: ReturnType<typeof vi.fn>;

  function montar() {
    save = vi.fn(() => of({}));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test' } },
        { provide: FinanceApiClient, useValue: { session: vi.fn(() => of(null)), saveDashboardLayout: save } },
      ],
    });
    const layout = TestBed.inject(DashboardLayoutService);
    layout.widgetDefaults.set(defaults);
    return layout;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => vi.useRealTimers());

  it('un cambio se guarda una sola vez tras la pausa', () => {
    const layout = montar();
    layout.resizeWidget('a', { cols: 4 });
    layout.resizeWidget('a', { cols: 5 });
    expect(save).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1000);

    expect(save).toHaveBeenCalledTimes(1);
    expect(JSON.parse(save.mock.calls[0][0]).widgets[0]).toEqual({ id: 'a', cols: 5, height: 360 });
  });

  it('los widgets ocultos viajan en el diseño guardado y vuelven al hidratar', () => {
    const layout = montar();
    layout.saveHiddenWidgets(['a']);
    vi.advanceTimersByTime(1000);

    const guardado = save.mock.calls[0][0];
    expect(JSON.parse(guardado).hidden).toEqual(['a']);

    const otro = montar();
    otro.hydrate(guardado);
    expect(otro.hiddenWidgets()).toEqual(['a']);
  });

  it('el diseño que llega del servidor reemplaza al local', () => {
    const layout = montar();
    const remote = {
      version: 2,
      widgets: [
        { id: 'b', cols: 12, height: 200 },
        { id: 'a', cols: 3, height: 300 },
      ],
      kpis: [],
    };

    layout.hydrate(JSON.stringify(remote));

    expect(layout.widgetFlow().map((item) => item.id)).toEqual(['b', 'a']);
    expect(layout.widgetFlow()[0].cols).toBe(12);
    expect(save).not.toHaveBeenCalled();
  });

  it('si el servidor no tiene diseño se sube el que había en este navegador', () => {
    const layout = montar();
    const key = `finanzas.dashboard.layout.v2.${TestBed.inject(AppStore).user()?.id ?? 'anon'}`;
    localStorage.setItem(key, JSON.stringify({ version: 2, widgets: [{ id: 'a', cols: 4, height: 300 }], kpis: [] }));

    layout.hydrate(null);
    vi.advanceTimersByTime(1000);

    expect(layout.widgetFlow()[0].cols).toBe(4);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('lo guardado en este navegador para una organización no se sube a otra', () => {
    const layout = montar();
    const store = TestBed.inject(AppStore);
    store.organization.set({ id: 'o1', name: 'Casa' });
    TestBed.tick();
    layout.hydrate(JSON.stringify({ version: 2, widgets: [{ id: 'a', cols: 4, height: 300 }], kpis: [] }));

    store.organization.set({ id: 'o2', name: 'Negocio' });
    TestBed.tick();
    layout.hydrate(null);
    vi.advanceTimersByTime(1000);

    expect(layout.customized()).toBe(false);
    expect(save).not.toHaveBeenCalled();
  });

  it('un guardado en espera sale en cuanto se va a cambiar de organización', async () => {
    const layout = montar();
    layout.resizeWidget('a', { cols: 4 });

    await TestBed.inject(GuardadosPendientes).terminar();

    expect(save).toHaveBeenCalledTimes(1);
  });

  it('restablecer Inicio conserva las vistas del Explorador de Reportes', () => {
    const layout = montar();
    layout.hydrate(
      '{"version":2,"widgets":[],"kpis":[],"reports":[{"id":"vista","title":"Gastos","wide":false,"config":{}}]}',
    );
    layout.reset();
    expect(layout.reportViews()?.[0]?.id).toBe('vista');
    vi.advanceTimersByTime(1000);
    expect(save).toHaveBeenCalledWith(expect.stringContaining('"reports"'));
  });
  it('un diseño roto del servidor se ignora y restablecer lo borra allá', () => {
    const layout = montar();
    layout.hydrate('{"version":9}');
    expect(layout.customized()).toBe(false);

    layout.resizeWidget('a', { cols: 4 });
    layout.reset();
    vi.advanceTimersByTime(1000);

    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(null);
  });

  it('una carga que llega con un guardado pendiente no pisa el cambio local', () => {
    const layout = montar();
    layout.resizeWidget('a', { cols: 4 });

    layout.hydrate(JSON.stringify({ version: 2, widgets: [{ id: 'a', cols: 12, height: 360 }], kpis: [] }));

    expect(layout.widgetFlow()[0].cols).toBe(4);
  });

  it('los KPI fijos ocultos quedan guardados y se pueden restaurar', () => {
    const layout = montar();

    layout.hideKpi('balance');
    expect(layout.hiddenKpis()).toEqual(['balance']);

    vi.advanceTimersByTime(1000);
    const guardado = JSON.parse(save.mock.calls[save.mock.calls.length - 1][0] as string) as { hiddenKpis?: string[] };
    expect(guardado.hiddenKpis).toEqual(['balance']);

    layout.showKpi('balance');
    expect(layout.hiddenKpis()).toEqual([]);
  });
});
