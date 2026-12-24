import { signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { AppStore, CAPABILITIES } from '@core/state';
import { TransportFalso } from '@testing/transport-falso';
import { PlanningFachada } from '../planning.fachada';
import { EjecucionDelPlanApi, type ApiAccionDelPlan } from './ejecucion-del-plan.api';
import { SeguimientoDeEjecucionComponent } from './seguimiento-de-ejecucion';

const ACCION: ApiAccionDelPlan = {
  id: 'accion-1',
  planId: 'plan-1',
  key: 'k',
  type: 'compra',
  month: '2026-10-01',
  name: 'Compra de prueba',
  amount: 100,
  currency: 'COP',
};

const fila = (id: string, date = '2026-10-01') => ({
  id,
  date,
  kind: 2,
  effect: 2,
  flow: 2,
  status: 2,
  description: id,
  amount: { base: '10', original: { amount: '10', currency: 'COP' }, rate: '1' },
  links: { account: 'a' },
  linkNames: {},
});

const pagina = (items: unknown[], hasNext = false) => ({
  items,
  total: null,
  hasNext,
  nextCursor: hasNext ? 'siguiente' : null,
});

describe('seguimiento: movimientos recientes para vincular', () => {
  const movements = vi.fn();

  async function asentar(fixture: ComponentFixture<unknown>) {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  async function abrir() {
    const fixture = TestBed.createComponent(SeguimientoDeEjecucionComponent);
    fixture.componentRef.setInput('tipo', 'plan.compras');
    const interno = fixture.componentInstance as unknown as { detalle: WritableSignal<ApiAccionDelPlan | null> };
    interno.detalle.set(ACCION);
    await asentar(fixture);
    const raiz = fixture.nativeElement as HTMLElement;
    const opciones = () =>
      [...raiz.querySelectorAll<HTMLOptionElement>('select option')].map((opcion) => opcion.value).filter(Boolean);
    return { fixture, raiz, opciones };
  }

  beforeEach(() => {
    movements.mockReset().mockReturnValue(of(pagina([])));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
        { provide: FinanceApiClient, useValue: { movements } },
        { provide: API_TRANSPORT, useValue: new TransportFalso() },
        { provide: CAPABILITIES, useValue: { allows: () => true } },
        {
          provide: PlanningFachada,
          useFactory: () => ({
            ejecucion: TestBed.inject(EjecucionDelPlanApi),
            organizacionId: signal('org-1'),
            hoy: signal('2026-10-15'),
          }),
        },
      ],
    });
    const store = TestBed.inject(AppStore);
    store.remoteState.set('ready');
    store.organization.set({ id: 'org-1' } as never);
  });

  it('lee del servidor, ordena por fecha y no usa la página visible', async () => {
    movements.mockReturnValue(of(pagina([fila('viejo', '2026-09-01'), fila('nuevo', '2026-10-02')])));
    TestBed.inject(AppStore).data.update((datos) => ({
      ...datos,
      movements: [
        {
          id: 'visible',
          date: '2026-10-09',
          description: 'visible',
          accountId: 'a',
          category: 'x',
          kind: 'expense',
          amount: -1,
          status: 'confirmed',
        },
      ],
    }));

    const { opciones, raiz } = await abrir();

    expect(opciones()).toEqual(['nuevo', 'viejo']);
    expect(raiz.textContent).not.toContain('Solo se muestran los más recientes');
  });

  it('avisa del recorte y aun así muestra la lista', async () => {
    movements.mockReturnValue(of(pagina([fila('uno')], true)));

    const { opciones, raiz } = await abrir();

    expect(opciones()).toEqual(['uno']);
    expect(raiz.textContent).toContain('Solo se muestran los más recientes');
    expect(movements).toHaveBeenCalledTimes(1);
  });

  it('muestra como máximo 60 y declara el recorte', async () => {
    movements.mockReturnValue(of(pagina(Array.from({ length: 61 }, (_, indice) => fila(`m${indice}`)))));

    const { opciones, raiz } = await abrir();

    expect(opciones()).toHaveLength(60);
    expect(raiz.textContent).toContain('Solo se muestran los más recientes');
  });

  it('si falla avisa y permite reintentar', async () => {
    movements.mockReturnValueOnce(throwError(() => new Error('caída'))).mockReturnValue(of(pagina([fila('uno')])));

    const { fixture, raiz, opciones } = await abrir();
    expect(raiz.textContent).toContain('No se pudieron cargar los recientes');

    [...raiz.querySelectorAll('button')].find((boton) => boton.textContent?.includes('Reintentar'))!.click();
    await asentar(fixture);

    expect(opciones()).toEqual(['uno']);
  });

  it('al cambiar de organización no deja opciones de la anterior', async () => {
    movements.mockReturnValueOnce(of(pagina([fila('uno')]))).mockReturnValue(new Subject());
    const { fixture, opciones, raiz } = await abrir();
    expect(opciones()).toEqual(['uno']);

    TestBed.inject(AppStore).organization.set({ id: 'org-2' } as never);
    await asentar(fixture);

    expect(opciones()).toEqual([]);
    expect(raiz.textContent).not.toContain(ACCION.name);
    expect(raiz.textContent).not.toContain('Detalle de la acción');
  });
});
