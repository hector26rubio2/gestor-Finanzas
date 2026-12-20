import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ApiWritesBus, FinanceApiClient, type ApiMovement } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore, type Movement } from '@core/state';
import { CashFlow, EconomicEffect, EMPTY_KIND_CATALOG, MovementKind } from '@core/utils/movement-kinds';
import { of } from 'rxjs';
import { ReportsFachada } from '../../reports.fachada';
import { ProyeccionYRecurrenciasDeReportesComponent } from './proyeccion-y-recurrencias-de-reportes';

const hoy = '2028-02-15';
const esEsteMes = { start: '2028-02-01', end: hoy };
const soloHistoricos = { start: '2027-10-01', end: '2028-01-31' };
const incluyeEsteMes = { ...soloHistoricos, end: hoy };
const acceso = [P.reportes.comparativo.ver, P.reportes.hallazgos.ver, P.movimientos.ver];
const fechasDeEsteMes = ['2028-02-03', '2028-02-08', hoy];

function movimientoDeApi(fecha: string): ApiMovement {
  const dinero = { amount: '15000', currency: 'COP' };
  return {
    id: fecha,
    date: fecha,
    kind: MovementKind.expense,
    effect: EconomicEffect.expense,
    flow: CashFlow.outflow,
    amount: { original: dinero, base: dinero, rate: '1', rateAsOf: fecha },
    links: { account: 'demo', category: 'test' },
    linkNames: {},
    origin: 1,
    description: 'Gasto actual',
    createdAt: fecha + 'T18:00:00Z',
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
  };
}

function montar(
  permisos: readonly string[],
  opciones: { completa?: boolean; rango?: { start: string; end: string }; apiParcial?: boolean } = {},
) {
  const completa = opciones.completa ?? true;
  const cifrasOcultas = signal(false);
  const organizacion = signal({ id: 'demo-1' });
  const rango = signal(opciones.rango ?? esEsteMes);
  const seleccionaOtroMes = !!opciones.rango;
  const reportMovements = vi.fn((): Movement[] => {
    const actuales = fechasDeEsteMes.map((date): Movement => ({
      id: date,
      date,
      description: 'Telefonía ficticia',
      accountId: 'test',
      category: 'Servicios',
      kind: 'expense',
      status: 'confirmed',
      recurrenceId: 'test',
      originalAmount: date === hoy ? 12.75 : 15000,
      originalCurrency: date === hoy ? 'USD' : 'COP',
      amount: -15000,
    }));
    const historia = {
      ...actuales[0],
      id: 'abc',
      date: '2028-01-15',
      description: 'Suscripción histórica',
      amount: -200000,
      recurrenceId: 'historica',
    };
    return seleccionaOtroMes ? (rango().end === hoy ? [historia, ...actuales] : [historia]) : actuales;
  });
  const reintentar = vi.fn();
  const movimientos = vi.fn(() =>
    of({ items: fechasDeEsteMes.map(movimientoDeApi), total: opciones.apiParcial ? 4 : 3, hasNext: false }),
  );
  const i18n = {
    t: (clave: string, datos?: Record<string, string | number>) =>
      datos ? [clave, ...Object.values(datos)].join(' ') : clave,
  };

  TestBed.configureTestingModule({
    imports: [ProyeccionYRecurrenciasDeReportesComponent],
    providers: [
      { provide: FinanceApiClient, useValue: { movements: movimientos } },
      { provide: I18nService, useValue: i18n },
      { provide: ApiWritesBus, useValue: { version: signal(0) } },
      {
        provide: AppStore,
        useValue: {
          hoy: () => hoy,
          remoteState: () => 'ready',
          user: () => ({ id: 'demo' }),
          organization: organizacion,
          kindCatalog: () => EMPTY_KIND_CATALOG,
          money: (monto: number, moneda: string) => moneda + ' ' + monto,
          data: () => ({ movements: [] }),
          recordarMovimientos: vi.fn(),
        },
      },
      {
        provide: ReportsFachada,
        useValue: {
          P,
          can: (permiso: string) => permisos.includes(permiso),
          dinero: (valor: number) => String(valor),
          i18n,
          cifrasOcultas,
          reportMovements,
          reportApiMovements: () => [],
          rangoDelReporte: rango,
          coberturaCompleta: () => completa,
          cargando: () => false,
          parcial: () => !completa,
          errorDeCarga: () => false,
          reintentar,
        },
      },
    ],
  });

  const fixture = TestBed.createComponent(ProyeccionYRecurrenciasDeReportesComponent);
  fixture.detectChanges();
  const raiz = fixture.nativeElement as HTMLElement;
  const calculo = () => raiz.querySelector('[data-slot="prevision-del-mes-actual"]');
  const suscripciones = () => raiz.querySelector('[data-slot="suscripciones-del-periodo"]');
  const cargar = () => {
    raiz.querySelector<HTMLButtonElement>('[data-slot="cargar-prevision-del-mes-actual"]')?.click();
    fixture.detectChanges();
  };
  return {
    fixture,
    raiz,
    cifrasOcultas,
    reportMovements,
    movimientos,
    calculo,
    suscripciones,
    cargar,
    rango,
    organizacion,
  };
}

describe('proyección y recurrencias en Reportes', () => {
  it('muestra la cifra estimada y una recurrencia únicamente cuando están autorizadas', () => {
    const { raiz, movimientos } = montar(acceso);
    expect(raiz.textContent).toContain('reports.projection.formula');
    const valores = raiz.querySelectorAll('dl.indicadores dd');
    expect([...valores].map((valor) => valor.textContent)).toEqual(['45000', '87000']);
    expect(raiz.querySelector('.metodo[open]')).toBeNull();
    expect(raiz.querySelector('.importe-de-evidencia dd')?.textContent).toBe('USD 12.75');
    expect(raiz.textContent).not.toContain('COP 15000');
    expect(raiz.textContent).toContain('reports.subscriptions.chooseRange');
    expect(raiz.querySelector('details[open] summary')?.textContent).toContain('reports.subscriptions.confirmed');
    expect(raiz.textContent).toContain('Telefonía ficticia');
    expect(movimientos).not.toHaveBeenCalled();
  });

  it('no lee movimientos para el panel de suscripciones sin el permiso de movimientos', () => {
    const { raiz, reportMovements, movimientos } = montar([P.reportes.hallazgos.ver], { rango: soloHistoricos });
    expect(raiz.textContent).not.toContain('Telefonía ficticia');
    expect(raiz.querySelector('section')).toBeNull();
    expect(reportMovements).not.toHaveBeenCalled();
    expect(movimientos).not.toHaveBeenCalled();
  });

  it('oculta ambas secciones en modo privado y no deja nombres ni valores en el DOM', () => {
    const { fixture, raiz, cifrasOcultas } = montar(acceso);
    cifrasOcultas.set(true);
    fixture.detectChanges();
    expect(raiz.querySelector('section')).toBeNull();
  });

  it('explica la cobertura incompleta y no publica estimaciones ni candidatos', () => {
    const { raiz } = montar(acceso, { completa: false });
    expect(raiz.textContent).toContain('reports.projection.partial');
    expect(raiz.textContent).toContain('reports.subscriptions.partial');
    expect(raiz.querySelector('dl')).toBeNull();
    expect(raiz.querySelector('details')).toBeNull();
  });

  it('abre el mes actual sin modificar el rango histórico ni reemplazar sus suscripciones', async () => {
    const {
      fixture,
      rango,
      calculo: estimacion,
      movimientos,
      suscripciones,
      cargar,
    } = montar(acceso, {
      rango: soloHistoricos,
    });
    expect(estimacion()?.textContent).toContain('reports.projection.currentRange 2028-02-01 2028-02-15');
    expect(estimacion()?.querySelector('dl')).toBeNull();
    expect(suscripciones()?.textContent).toContain('reports.subscriptions.selectedRange 2027-10-01 2028-01-31');
    expect(suscripciones()?.textContent).toContain('Suscripción histórica');
    expect(movimientos).not.toHaveBeenCalled();
    cargar();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(estimacion()?.textContent).toContain('87000');
    });
    expect(movimientos).toHaveBeenCalledTimes(1);
    expect(movimientos.mock.calls[0]).toMatchObject([{ filter: { range: esEsteMes } }]);
    expect(rango()).toEqual(soloHistoricos);
    expect(suscripciones()?.textContent).toContain('Suscripción histórica');
    expect(suscripciones()?.textContent).not.toContain('Gasto actual');
  });

  it('reaprovecha una cobertura completa que abarca este mes, pero no extrapola gastos históricos', () => {
    const { calculo, movimientos } = montar(acceso, { rango: incluyeEsteMes });
    expect(calculo()?.textContent).toContain('87000');
    expect(calculo()?.textContent).not.toContain('245000');
    expect(movimientos).not.toHaveBeenCalled();
  });

  it('no extrapola a partir de una respuesta incompleta y descarta la consulta al cambiar de organización', async () => {
    const { fixture, calculo, cargar, organizacion, movimientos } = montar(acceso, {
      rango: soloHistoricos,
      apiParcial: true,
    });
    cargar();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(calculo()?.textContent).toContain('reports.projection.partial');
    });
    expect(calculo()?.querySelector('dl')).toBeNull();
    organizacion.set({ id: 'demo-2' });
    fixture.detectChanges();
    expect(calculo()?.textContent).toContain('reports.projection.loadCurrent');
    expect(movimientos).toHaveBeenCalledTimes(1);
  });
});
