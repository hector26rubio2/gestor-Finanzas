import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ApiWritesBus, BudgetsApi, type ApiBudget, type ApiMovement } from '@core/api';
import { P } from '@core/modelo';
import { AppStore } from '@core/state';
import { CashFlow, EconomicEffect, MovementKind } from '@core/utils/movement-kinds';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ReportsFachada } from '../../reports.fachada';
import { LecturaFinancieraDeReportesComponent } from './lectura-financiera-de-reportes';

function presupuesto(nombre: string, gasto = '0'): ApiBudget {
  const dinero = (amount: string) => ({ currency: 'COP', amount });
  return {
    id: 'presupuesto-1',
    category: { id: 'categoria-1', name: nombre },
    monthlyLimit: dinero('250'),
    updatedAt: '2026-12-08T00:00:00Z',
    usage: { usage: dinero(gasto), usagePercent: '20', status: 'ok' },
  };
}

function montar(permisos: string[]) {
  const capacidades = signal(permisos);
  const usuario = signal({ id: 'usuario-1' });
  const organizacion = signal({ id: 'organizacion-1' });
  const movimientos = signal<readonly ApiMovement[] | null>([]);
  const datos = signal<'ready' | 'loading'>('ready');
  const peticiones: Subject<readonly ApiBudget[]>[] = [];
  const budgets = vi.fn(() => {
    const respuesta = new Subject<readonly ApiBudget[]>();
    peticiones.push(respuesta);
    return respuesta.asObservable();
  });
  const mesDeCorte = signal('2026-12');
  const f = {
    mesDeCorte,
    esHistorico: () => mesDeCorte() < '2026-12',
    reportPeriod: () => '1',
    rangoDelReporte: () => ({ start: mesDeCorte() + '-01', end: mesDeCorte() + '-09' }),
    reportCategories: () => [{ name: 'Mercado histórico', value: 75 }],
    can: (permiso: string) => capacidades().includes(permiso),
    i18n: { t: (clave: string) => clave },
    dinero: (n: number) => '$' + n,
    parcial: () => false,
    cargando: () => false,
    errorDeCarga: () => false,
    reportIncome: () => 120,
    reportExpenses: () => 40,
    reportNet: () => 80,
    reportApiMovements: movimientos,
  };
  TestBed.configureTestingModule({
    imports: [LecturaFinancieraDeReportesComponent],
    providers: [
      {
        provide: AppStore,
        useValue: {
          user: usuario,
          organization: organizacion,
          remoteState: datos,
          hoy: () => '2026-12-09',
          preferences: () => ({ locale: 'es-CO' }),
        },
      },
      { provide: ReportsFachada, useValue: f },
      { provide: BudgetsApi, useValue: { budgets } },
      { provide: ApiWritesBus, useValue: { version: () => 0 } },
    ],
  });
  const fixture = TestBed.createComponent(LecturaFinancieraDeReportesComponent);
  const vista = fixture.nativeElement as HTMLElement;
  fixture.detectChanges();
  return { budgets, mesDeCorte, capacidades, peticiones, movimientos, fixture, vista, organizacion, datos };
}

describe('Lectura financiera de Reportes (permisos y datos)', () => {
  it('permite abrir los paneles cerrados al iniciar el resumen compacto', () => {
    const { fixture, vista } = montar([P.reportes.comparativo.ver, P.cuentas.categorias.listar]);
    fixture.componentRef.setInput('inicioPlegado', true);
    fixture.detectChanges();
    const [flujo, presupuestos] = vista.querySelectorAll<HTMLDetailsElement>('details.panel');
    expect(flujo.open).toBe(false);
    expect(presupuestos.open).toBe(false);
    expect(flujo.getAttribute('name')).toBe(presupuestos.getAttribute('name'));
    flujo.querySelector('summary')?.click();
    expect(flujo.open).toBe(true);
    flujo.querySelector('summary')?.click();
    expect(flujo.open).toBe(false);
    presupuestos.querySelector('summary')?.click();
    expect(presupuestos.open).toBe(true);
  });

  it('da jerarquía al neto y usa la barra como refuerzo de cifras con etiqueta', () => {
    const { vista } = montar([P.reportes.comparativo.ver, P.reportes.deuda.ver, P.reportes.patrimonio.ver]);
    expect(vista.querySelectorAll('.grupos article')).toHaveLength(4);
    expect(vista.querySelector('.grupo-resultado .neta dt')?.textContent).toContain('reports.finance.net');
    expect(vista.querySelector('.grupo-resultado .neta dd')?.textContent).toContain('$80');
    expect(vista.querySelector('.grupo-resultado .balance-bar')?.getAttribute('aria-hidden')).toBe('true');
    expect(vista.querySelector('.grupo-resultado .balance-bar span')?.getAttribute('style')).toContain('75%');
  });

  it('marca el presupuesto excedido sin falsear los valores ni esconder su desglose', () => {
    const { peticiones, fixture, vista } = montar([P.cuentas.categorias.listar]);
    peticiones[0].next([presupuesto('Mercado ficticio', '300')]);
    fixture.detectChanges();
    const card = vista.querySelector<HTMLDetailsElement>('details.presupuesto');
    expect(card?.classList.contains('excedido')).toBe(true);
    expect(card?.querySelector('progress')?.value).toBe(1);
    expect(card?.querySelector('.presupuesto-cifras')?.textContent).toContain('$300');
    expect(card?.querySelector('.chip-restante')?.textContent).toContain('$-50');
    expect(card?.querySelector('.presupuesto-detalle')?.textContent).toContain('reports.finance.budgets.unreconciled');
  });

  it('no hace la petición de presupuesto si falta la capacidad y no muestra otros bloques sin permiso', () => {
    const { budgets, vista } = montar([P.reportes.comparativo.ver]);
    expect(budgets).not.toHaveBeenCalled();
    expect(vista.textContent).not.toContain('reports.finance.budgets.title');
    expect(vista.textContent).not.toContain('reports.finance.investments.title');
    expect(vista.textContent).toContain('reports.finance.cash.title');
  });

  it('borra la vista al cambiar de organización y descarta respuestas obsoletas', () => {
    const { peticiones, fixture, vista, organizacion } = montar([P.cuentas.categorias.listar]);
    peticiones[0].next([presupuesto('Categoría de prueba A')]);
    fixture.detectChanges();
    expect(vista.textContent).toContain('Categoría de prueba A');

    organizacion.set({ id: 'organizacion-2' });
    fixture.detectChanges();
    expect(vista.textContent).not.toContain('Categoría de prueba A');
    peticiones[0].next([presupuesto('Respuesta atrasada de A')]);
    peticiones[1].next([presupuesto('Categoría de prueba B')]);
    fixture.detectChanges();
    expect(vista.textContent).not.toContain('Respuesta atrasada de A');
    expect(vista.textContent).toContain('Categoría de prueba B');
  });

  it('conserva el total de presupuesto sin mostrar descripciones sin permiso de Movimientos', () => {
    const { capacidades, peticiones, movimientos, fixture, vista } = montar([P.cuentas.categorias.listar]);
    peticiones[0].next([presupuesto('Mercado ficticio', '50')]);
    movimientos.set([
      {
        id: 'gasto-1',
        date: '2026-12-09',
        description: 'Compra ficticia A',
        amount: {
          base: { currency: 'COP', amount: '50' },
          original: { currency: 'COP', amount: '50' },
          rate: '1',
          rateAsOf: '2026-12-09',
        },
        kind: MovementKind.expense,
        flow: CashFlow.outflow,
        effect: EconomicEffect.expense,
        links: { category: 'categoria-1', account: 'banco-1' },
        linkNames: {},
        origin: 0,
        createdAt: '',
        reversalOf: null,
        reversedBy: null,
        purchaseApr: null,
      },
    ]);
    fixture.detectChanges();
    expect(vista.textContent).toContain('$50');
    expect(vista.textContent).toContain('reports.finance.budgets.unreconciled');
    expect(vista.textContent).not.toContain('Compra ficticia A');

    capacidades.set([P.cuentas.categorias.listar, P.movimientos.ver]);
    fixture.detectChanges();
    expect(vista.querySelector('.presupuesto > summary')?.textContent).toContain('Mercado ficticio');
    expect(vista.querySelector('details li')?.textContent).toContain('Compra ficticia A');

    movimientos.set(null);
    fixture.detectChanges();
    expect(vista.textContent).not.toContain('Compra ficticia A');
    expect(vista.textContent).toContain('$50');
  });
  it('muestra gasto real de un mes pasado sin reutilizar el límite vigente', () => {
    const { budgets, mesDeCorte, peticiones, vista, fixture } = montar([
      P.cuentas.categorias.listar,
      P.reportes.categorias.ver,
    ]);
    peticiones[0].next([presupuesto('Presupuesto de diciembre')]);
    fixture.detectChanges();
    expect(vista.textContent).toContain('Presupuesto de diciembre');
    mesDeCorte.set('2026-10');
    fixture.detectChanges();
    expect(vista.textContent).not.toContain('Presupuesto de diciembre');
    expect(vista.textContent).toContain('Mercado histórico');
    expect(vista.textContent).toContain('$75');
    expect(vista.textContent).toContain('reports.overview.historicalBudget');
    expect(budgets).toHaveBeenCalledTimes(1);
  });
  it('muestra el gasto y el límite arriba, sin desplegar las categorías', () => {
    const { peticiones, fixture, vista } = montar([P.cuentas.categorias.listar]);
    peticiones[0].next([presupuesto('Mercado ficticio', '300')]);
    fixture.detectChanges();
    const cabecera = vista.querySelector('[data-slot="presupuesto-presentacion"]');
    expect(cabecera?.textContent).toContain('$300');
    expect(cabecera?.textContent).toContain('$250');
    expect(cabecera?.querySelector('.chip-excedido')).not.toBeNull();
  });
});
