import { ApplicationRef, DestroyRef, Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ObligationsApi, RecurrencesApi } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { P } from '@core/modelo';
import { AppStore } from '@core/state';
import { CompromisosService } from './compromisos.service';

const estabilizar = async () => {
  await TestBed.inject(ApplicationRef).whenStable();
  TestBed.tick();
  await TestBed.inject(ApplicationRef).whenStable();
};

describe('CompromisosService', () => {
  const projectedCalendar = vi.fn();
  const recurrences = vi.fn();
  const obligations = vi.fn();

  function montar() {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: RecurrencesApi, useValue: { projectedCalendar, recurrences } },
        { provide: ObligationsApi, useValue: { obligations } },
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test' } },
      ],
    });
    const app = TestBed.inject(AppStore);
    app.user.set({
      id: 'u1',
      name: 'Ana',
      email: 'ana@example.test',
      capabilities: [P.calendario.ver, P.calendario.recurrencias.listar, P.personas.obligaciones.listar],
    });
    app.organization.set({ id: 'o1', name: 'Personal' });
    app.remoteState.set('ready');
    app.data.update((data) => ({
      ...data,
      accounts: [
        { id: 'visa', name: 'Visa Oro', type: 'credit', currency: 'DOP', openingBalance: 0, cutDay: 15, dueDay: 5 },
      ],
    }));
    return TestBed.inject(CompromisosService);
  }

  beforeEach(() => {
    projectedCalendar.mockReset().mockReturnValue(of([]));
    recurrences.mockReset().mockReturnValue(of([]));
    obligations.mockReset().mockReturnValue(of([]));
  });

  it('no pide nada hasta que alguien lo solicita y pide cada recurso una sola vez', async () => {
    const servicio = montar();
    await estabilizar();
    expect(projectedCalendar).not.toHaveBeenCalled();

    const destruccion = TestBed.inject(Injector).get(DestroyRef);
    servicio.solicitar(destruccion);
    servicio.solicitar(destruccion);
    await estabilizar();

    expect(projectedCalendar).toHaveBeenCalledTimes(1);
    expect(recurrences).toHaveBeenCalledTimes(1);
    expect(obligations).toHaveBeenCalledTimes(1);
  });

  it('deriva los cortes y pagos de las tarjetas del rango pedido', async () => {
    const servicio = montar();
    const hoy = TestBed.inject(AppStore).hoy();
    const mes = hoy.slice(0, 7);

    const delMes = servicio.entre(`${mes}-01`, `${mes}-31`).filter((c) => c.cuentaId === 'visa');

    expect(delMes.map((c) => c.tipo).sort()).toEqual(['corte-tarjeta', 'pago-tarjeta']);
    expect(servicio.delDia(`${mes}-15`).map((c) => c.tipo)).toEqual(['corte-tarjeta']);
  });
});
