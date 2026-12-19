import { ApplicationRef, DestroyRef, Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject, firstValueFrom, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type ApiProjectedOccurrence, type ApiRecurrence, ObligationsApi, RecurrencesApi } from '@core/api';
import { ApiWritesBus } from '@core/api/api-writes';
import { AgendaRemota } from './agenda-remota';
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

  it('comparte una lectura activa entre el resumen y la agenda, y no guarda una respuesta para la próxima recarga', async () => {
    const servicio = montar();
    const agenda = TestBed.inject(AgendaRemota);
    const pendiente = new Subject<readonly ApiRecurrence[]>();
    recurrences.mockReturnValueOnce(pendiente);
    const lectura = firstValueFrom(agenda.recurrentes());
    servicio.solicitar(TestBed.inject(Injector).get(DestroyRef));
    TestBed.tick();

    expect(recurrences).toHaveBeenCalledTimes(1);
    pendiente.next([]);
    pendiente.complete();
    await expect(lectura).resolves.toEqual([]);
    await estabilizar();

    await firstValueFrom(agenda.recurrentes());
    expect(recurrences).toHaveBeenCalledTimes(2);
  });

  it('conserva el rango exacto y separa escrituras y organizaciones aunque haya una lectura pendiente', async () => {
    montar();
    const agenda = TestBed.inject(AgendaRemota);
    const rango = ['2035-08-01', '2037-01-31'] as const;
    const pendiente = new Subject<readonly ApiProjectedOccurrence[]>();
    projectedCalendar.mockReturnValueOnce(pendiente);

    const primera = firstValueFrom(agenda.proyeccion(...rango));
    const compartida = firstValueFrom(agenda.proyeccion(...rango));
    expect(projectedCalendar).toHaveBeenCalledTimes(1);
    expect(projectedCalendar).toHaveBeenCalledWith(...rango);

    await firstValueFrom(agenda.proyeccion('2035-09-01', '2036-01-31'));
    TestBed.inject(AppStore).organization.set({ id: 'o2', name: 'Otra organización' });
    await firstValueFrom(agenda.proyeccion(...rango));
    TestBed.inject(AppStore).organization.set({ id: 'o1', name: 'Personal' });
    TestBed.inject(ApiWritesBus).notify();
    await firstValueFrom(agenda.proyeccion(...rango));
    expect(projectedCalendar).toHaveBeenCalledTimes(4);

    pendiente.next([]);
    pendiente.complete();
    await expect(Promise.all([primera, compartida])).resolves.toEqual([[], []]);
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
