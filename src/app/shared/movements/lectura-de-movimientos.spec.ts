import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiWritesBus, FinanceApiClient } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AppStore, CAPABILITIES } from '@core/state';
import { crearLecturaDeMovimientos } from './lectura-de-movimientos';
import type { ConsultaDeRecorrido } from './recorrer-movimientos';

const fila = (id: string) => ({
  id,
  date: '2026-10-01',
  kind: 2,
  effect: 2,
  flow: 2,
  status: 2,
  description: id,
  amount: { base: '10', original: { amount: '10', currency: 'COP' }, rate: '1' },
  links: { account: 'a' },
  linkNames: {},
});

const pagina = (ids: string[], hasNext = false, total: number | null = null) => ({
  items: ids.map(fila),
  total,
  hasNext,
  nextCursor: hasNext ? `tras-${ids.at(-1)}` : null,
});

describe('lectura explícita de movimientos', () => {
  const movements = vi.fn();
  let permitido = signal(true);
  let consulta = signal<ConsultaDeRecorrido | null>(null);

  function montar(opciones?: { maximoDePaginas?: number }) {
    const lectura = TestBed.runInInjectionContext(() => crearLecturaDeMovimientos(consulta, opciones));
    TestBed.tick();
    return lectura;
  }

  async function asentar() {
    TestBed.tick();
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  beforeEach(() => {
    movements.mockReset();
    permitido = signal(true);
    consulta = signal<ConsultaDeRecorrido | null>({ filter: { accounts: ['a'] } });
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
        { provide: FinanceApiClient, useValue: { movements } },
        { provide: CAPABILITIES, useValue: { allows: () => permitido() } },
      ],
    });
    const store = TestBed.inject(AppStore);
    store.remoteState.set('ready');
    store.organization.set({ id: 'org-1' } as never);
    store.data.update((datos) => ({ ...datos, movements: [] }));
  });

  it('recorre todas las páginas de la consulta y solo entonces está completa', async () => {
    movements.mockReturnValueOnce(of(pagina(['1'], true, 2))).mockReturnValueOnce(of(pagina(['2'], false, 2)));

    const lectura = montar();
    await asentar();

    expect(lectura.estado()).toBe('completa');
    expect(lectura.movimientos().map((m) => m.id)).toEqual(['1', '2']);
    expect(movements.mock.calls[1][0]).toMatchObject({ filter: { accounts: ['a'] }, page: 2 });
  });

  it('un corte por límite queda como incompleto', async () => {
    movements.mockReturnValue(of(pagina(['1'], true)));

    const lectura = montar({ maximoDePaginas: 1 });
    await asentar();

    expect(lectura.estado()).toBe('incompleta');
    expect(movements).toHaveBeenCalledTimes(1);
  });

  it('un fallo no deja datos y se puede reintentar', async () => {
    movements.mockReturnValueOnce(throwError(() => new Error('caída'))).mockReturnValue(of(pagina(['1'])));

    const lectura = montar();
    await asentar();
    expect(lectura.estado()).toBe('error');
    expect(lectura.movimientos()).toEqual([]);

    lectura.reintentar();
    await asentar();
    expect(lectura.estado()).toBe('completa');
  });

  it('cambiar la consulta cancela la anterior y descarta su respuesta', async () => {
    const lenta = new Subject<ReturnType<typeof pagina>>();
    movements.mockReturnValueOnce(lenta).mockReturnValue(of(pagina(['nueva'])));

    const lectura = montar();
    consulta.set({ filter: { accounts: ['b'] } });
    await asentar();

    expect(lenta.observed).toBe(false);
    expect(lectura.movimientos().map((m) => m.id)).toEqual(['nueva']);
  });

  it('cambiar de organización o escribir invalida lo leído antes de la nueva respuesta', async () => {
    movements.mockReturnValueOnce(of(pagina(['1']))).mockReturnValue(new Subject());
    const lectura = montar();
    await asentar();

    TestBed.inject(AppStore).organization.set({ id: 'org-2' } as never);
    expect(lectura.estado()).toBe('cargando');
    expect(lectura.movimientos()).toEqual([]);

    await asentar();
    expect(movements).toHaveBeenCalledTimes(2);

    TestBed.inject(ApiWritesBus).notify();
    await asentar();
    expect(movements).toHaveBeenCalledTimes(3);
    expect(lectura.estado()).toBe('cargando');
  });

  it('sin permiso no lee nada', async () => {
    permitido.set(false);

    const lectura = montar();
    await asentar();

    expect(lectura.estado()).toBe('no-disponible');
    expect(movements).not.toHaveBeenCalled();
  });
});
